/**
 * VCJ-14: devolver parte de una venta de control desde el turno: la mercadería vuelve a su bodega, el dinero baja
 * primero la deuda y la venta queda como estaba.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anular,
  articuloALaVenta,
  darPermiso,
  existenciaDe,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { devolucionesDe, devolver, pedidoDeDevolucion, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import { nuevoCliente } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'DevolucionDeVenta');
  await permitirDevolver(e);
  await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
    e.formaId,
  ]);
  await darPermiso(e, e.vendedorId, 'cuentas-por-cobrar.ventas.credito');
  // El turno es de quien vende: el de otra persona pide además que ella acepte la salida.
  await comoPropietario('update cuentas_por_cobrar.turnos set responsable_id = $1 where id = $2', [
    e.vendedorId,
    e.turnoId,
  ]);
});

/** Dos refrescos de Q10.00 pagados en efectivo. */
async function ventaDeDos(cambios: Record<string, unknown> = {}) {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  const venta = await vender(e, [productoId], cambios);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const { id, lineas } = venta.cuerpo;
  return { articuloId, venta: venta.cuerpo, ventaId: id as string, lineaId: lineas[0].id as string };
}

const entrega = () => ({ medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' });

const salidasDelTurno = (ventaId: string) =>
  comoPropietario(
    `select m.tipo, m.monto from cuentas_por_cobrar.movimientos_de_caja m
       join cuentas_por_cobrar.devoluciones_de_venta d on d.id = m.devolucion_de_venta_id where d.venta_id = $1`,
    [ventaId],
  );

describe('devolver parte de una venta de control de contado', () => {
  it('pide otra persona, devuelve el efectivo del turno y la mercadería a la bodega', async () => {
    const { articuloId, ventaId, lineaId } = await ventaDeDos();
    const pedido = pedidoDeDevolucion([{ lineaId, cantidad: '1' }], entrega());

    const sinOtra = await e.vendedor.post(devolucionesDe(ventaId), pedido);
    expect(sinOtra.cuerpo.error?.codigo).toBe('autorizacion_requerida');

    const devuelta = await devolver(e, ventaId, pedido);

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(devuelta.cuerpo).toMatchObject({ total: '10.00', aLaDeuda: '0.00', entregado: '10.00', aFavor: '0.00' });
    expect(await existenciaDe(articuloId)).toBe(9);
    expect(await salidasDelTurno(ventaId)).toEqual([{ tipo: 'devolucion', monto: '10.00' }]);
    const repetida = await e.vendedor.post(devolucionesDe(ventaId), pedido);
    expect(repetida.cuerpo.id).toBe(devuelta.cuerpo.id);
    expect((await e.cuenta.propietario.get(devolucionesDe(ventaId))).cuerpo).toHaveLength(1);
  });

  it('no deja devolver más de lo vendido, ni anular la venta que tiene devoluciones', async () => {
    const { venta, ventaId, lineaId } = await ventaDeDos();
    await devolver(e, ventaId, pedidoDeDevolucion([{ lineaId, cantidad: '1' }], entrega()));

    const demas = await e.vendedor.post(
      devolucionesDe(ventaId),
      pedidoDeDevolucion([{ lineaId, cantidad: '2' }], entrega()),
    );
    const anulada = await anular(e, venta);

    expect(demas.cuerpo.error?.codigo).toBe('devolucion_mayor_que_lo_vendido');
    expect(anulada.cuerpo.error?.codigo).toBe('venta_con_devoluciones');
  });

  it('muestra lo que queda por devolver', async () => {
    const { ventaId, lineaId } = await ventaDeDos();
    await devolver(e, ventaId, pedidoDeDevolucion([{ lineaId, cantidad: '1' }], entrega()));

    const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);

    expect(datos.cuerpo, JSON.stringify(datos.cuerpo)).toMatchObject({
      total: '20.00',
      deudaDeLaVenta: '0.00',
      lineas: [{ vendida: '2.0000', devuelta: '1.0000', porDevolver: '1.0000', devuelto: '10.00' }],
    });
  });
});

describe('devolver de una venta al crédito', () => {
  it('baja la deuda de esa venta sin sacar dinero', async () => {
    const clienteId = await nuevoCliente(e, 'Fiado Devuelto');
    const { ventaId, lineaId } = await ventaDeDos({ clienteId, condicion: 'credito', pagos: [] });
    const pedido = pedidoDeDevolucion([{ lineaId, cantidad: '1' }]);

    const devuelta = await devolver(e, ventaId, pedido);

    expect(devuelta.cuerpo, JSON.stringify(devuelta.cuerpo)).toMatchObject({ aLaDeuda: '10.00', entregado: '0.00' });
    const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);
    expect(datos.cuerpo.deudaDeLaVenta).toBe('10.00');
    expect(await salidasDelTurno(ventaId)).toEqual([]);
  });
});
