/**
 * VCJ-14: lo que bajó la deuda sin ser dinero firme. Con castigo o diferencia perdonada no se devuelve, y un abono con
 * cheque pide confirmarlo antes de entregar dinero.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { devolucionesDe, pedidoDeDevolucion, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import { nuevoCliente } from './ventas-vcj8.soporte.js';
import { fijarTopeDeCobroDirecto, P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'DevolucionConDeuda');
  await permitirDevolver(e);
  await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
    e.formaId,
  ]);
  await darPermiso(e, e.vendedorId, `${P}.ventas.credito`);
  // El tope de fábrica (cero) pediría una segunda persona para el cobro directo con cheque.
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 10_000);
});

/** Dos refrescos de Q10.00 al crédito. */
async function fiado(nombre: string) {
  const clienteId = await nuevoCliente(e, nombre);
  const { productoId } = await articuloALaVenta(e, 10);
  const venta = await vender(e, [productoId], { clienteId, condicion: 'credito', pagos: [] });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const ventaId = venta.cuerpo.id as string;
  const [fila] = await comoPropietario<{ cargo_id: string }>(
    'select cargo_id from cuentas_por_cobrar.ventas where id = $1',
    [ventaId],
  );
  return { clienteId, ventaId, lineaId: venta.cuerpo.lineas[0].id as string, cargoId: fila!.cargo_id };
}

const devolverUno = (ventaId: string, lineaId: string) =>
  e.vendedor.post(
    devolucionesDe(ventaId),
    pedidoDeDevolucion([{ lineaId, cantidad: '1' }], {
      ...{ destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan' },
    }),
  );

async function esperarRechazo({ ventaId, lineaId }: { ventaId: string; lineaId: string }, mensaje: RegExp) {
  const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);
  const devuelta = await devolverUno(ventaId, lineaId);
  for (const respuesta of [datos, devuelta]) {
    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('venta_no_se_devuelve');
    expect(respuesta.cuerpo.error.mensaje).toMatch(mensaje);
  }
}

const castigar = async (cargoId: string, monto: string) => {
  const respuesta = await e.cuenta.propietario.post(`/api/${P}/castigos`, {
    ...{ cargoId, monto, causa: 'gestion_agotada', motivo: 'No paga', respaldo: 'Tres cartas' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

describe('devolver una venta cuya deuda bajó sin dinero', () => {
  it.each([
    ['total', '20.00'],
    ['parcial', '5.00'],
  ])('con castigo %s no sale dinero: se anula primero', async (caso, monto) => {
    const venta = await fiado(`Castigado ${caso}`);
    await castigar(venta.cargoId, monto);

    await esperarRechazo(venta, /castigo/);
  });

  it('con una diferencia perdonada tampoco', async () => {
    const venta = await fiado('Perdonado');
    await comoPropietario(
      `insert into cuentas_por_cobrar.ajustes_de_saldo
         (empresa_id, cliente_id, documento_id, monto, fecha, causa, motivo, creado_por)
       select empresa_id, cliente_id, id, 0.50, fecha_emision, 'diferencia_menor', 'Centavos', $2
         from cuentas_por_cobrar.documentos where id = $1`,
      [venta.cargoId, e.vendedorId],
    );

    await esperarRechazo(venta, /diferencia/);
  });

  it('abonada con un cheque sin confirmar: no se entrega, queda a favor', async () => {
    const { clienteId, ventaId, lineaId, cargoId } = await fiado('Cheque sin fondos');
    const cobro = await e.cuenta.propietario.post(`/api/${P}/cobros`, {
      ...{ clienteId, forma: 'directo', medio: 'cheque', monto: '20.00', fecha: HOY },
      ...{ referencia: '123', bancoDelCheque: 'Banco', aplicaciones: [{ cargoId, monto: '20.00' }] },
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);
    const devuelta = await devolverUno(ventaId, lineaId);

    expect(datos.cuerpo).toMatchObject({ pagadaConCheque: true, destinosPosibles: ['a_favor'] });
    expect(devuelta.cuerpo.error?.codigo).toBe('cheque_sin_confirmar');
  });
});

describe('una deuda castigada que se recuperó con cheque', () => {
  it('cuenta como pagada con cheque: no se entrega dinero sin confirmarlo', async () => {
    const venta = await fiado('Recuperado Con Cheque');
    await castigar(venta.cargoId, '20.00');
    const { propietario } = e.cuenta;
    const castigos = await propietario.get(`/api/${P}/castigos?cargoId=${venta.cargoId}`);
    const castigoId = castigos.cuerpo.filas[0].id as string;
    const recuperada = await propietario.post(`/api/${P}/castigos/${castigoId}/recuperaciones`, {
      ...{ monto: '20.00', motivo: 'Pagó al fin' },
    });
    expect(recuperada.estado, JSON.stringify(recuperada.cuerpo)).toBeLessThan(300);
    const cobro = await propietario.post(`/api/${P}/cobros`, {
      ...{ clienteId: venta.clienteId, forma: 'directo', medio: 'cheque', monto: '20.00' },
      ...{ referencia: 'CH-1', bancoDelCheque: 'Industrial' },
      aplicaciones: [{ cargoId: venta.cargoId, monto: '20.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const datos = await e.vendedor.get(`${VENTAS}/${venta.ventaId}/devolucion`);
    const devuelta = await devolverUno(venta.ventaId, venta.lineaId);

    expect(datos.cuerpo.pagadaConCheque, JSON.stringify(datos.cuerpo)).toBe(true);
    expect(devuelta.cuerpo.error?.codigo).toBe('cheque_sin_confirmar');
  });
});
