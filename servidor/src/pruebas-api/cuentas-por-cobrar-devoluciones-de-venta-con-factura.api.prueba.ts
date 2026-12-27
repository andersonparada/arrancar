/** VCJ-14: devolver de una venta con factura anota su nota de crédito: el libro, la cartera, la bodega y la caja. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularDevolucion,
  devolucionesDe,
  devolver,
  nota,
  pedidoDeDevolucion,
} from './ventas-con-devolucion.soporte.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'devolverconfactura');
  for (const accion of ['devolver', 'anular-devolucion']) {
    await comoPropietario(
      'insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) select $1, id, $3 from core.usuarios where usuario = $2',
      [e.cuenta.cuentaId, e.usuarioDelEncargado, `cuentas-por-cobrar.ventas.${accion}`],
    );
  }
});

async function vender(cambios: Record<string, unknown> = {}) {
  const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { ventaId: respuesta.cuerpo.id as string, lineaId: respuesta.cuerpo.lineas[0].id as string };
}

const efectivoGuardado = async () => {
  const respuesta = await e.dueno.get(
    `/api/cuentas-por-cobrar/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`,
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.dineroGuardado.saldoFinal.efectivo as string;
};

/** Diez de los cien quintales: Q1,120.00 con Q120.00 de IVA. */
const diezDevueltos = (lineaId: string, cambios: Record<string, unknown> = {}) =>
  pedidoDeDevolucion([{ lineaId, cantidad: '10' }], { nota: nota('1120.00'), quien: e.dueno, ...cambios });

const loQueQuedo = (ventaId: string) =>
  comoPropietario(
    `select d.total as devuelto, d.a_la_deuda, d.entregado, c.origen, c.tipo_dte, n.total as nota, n.iva
       from cuentas_por_cobrar.devoluciones_de_venta d
       join cuentas_por_cobrar.certificaciones_fel c on c.id = d.certificacion_id
       join libro_de_ventas.documentos n on n.id = c.documento_de_libro_id
      where d.venta_id = $1`,
    [ventaId],
  );

describe('devolver de una venta con factura', () => {
  it('al crédito: la nota baja la deuda y la mercadería vuelve', async () => {
    const { ventaId, lineaId } = await vender();
    const antes = await existenciaDe(e.articuloId);

    const devuelta = await devolver(e, ventaId, diezDevueltos(lineaId));

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await loQueQuedo(ventaId)).toEqual([
      {
        ...{ devuelto: '1120.00', a_la_deuda: '1120.00', entregado: '0.00' },
        ...{ origen: 'devolucion', tipo_dte: 'NCRE', nota: '1120.00', iva: '120.00' },
      },
    ]);
    expect(await existenciaDe(e.articuloId)).toBe(antes + 10);
  });

  it('de contado: el efectivo sale del turno', async () => {
    const contado = { condicion: 'contado', pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }] };
    const { ventaId, lineaId } = await vender(contado);
    const entrega = { destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' };

    const antes = await efectivoGuardado();

    const devuelta = await devolver(e, ventaId, diezDevueltos(lineaId, entrega));

    // Ya lo restó el turno: el dinero guardado no cambia.
    expect(await efectivoGuardado()).toBe(antes);

    expect(devuelta.cuerpo, JSON.stringify(devuelta.cuerpo)).toMatchObject({ aLaDeuda: '0.00', entregado: '1120.00' });
    expect(
      await comoPropietario(
        `select m.monto from cuentas_por_cobrar.movimientos_de_caja m
           join cuentas_por_cobrar.devoluciones_de_venta d on d.id = m.devolucion_de_venta_id where d.venta_id = $1`,
        [ventaId],
      ),
    ).toEqual([{ monto: '1120.00' }]);
  });

  it('anularla anula su nota y la factura vuelve a deber todo', async () => {
    const { ventaId, lineaId } = await vender();
    const antes = await existenciaDe(e.articuloId);
    const devuelta = await devolver(e, ventaId, diezDevueltos(lineaId));

    const sinCausa = await anularDevolucion(e, devuelta.cuerpo, { quien: e.dueno });
    const anulada = await anularDevolucion(e, devuelta.cuerpo, { quien: e.dueno, causa: 'error_de_captura' });

    expect(sinCausa.cuerpo.error?.codigo).toBe('venta_invalida');
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existenciaDe(e.articuloId)).toBe(antes);
    expect(
      await comoPropietario(
        `select n.estado, c.descartada_en is not null as descartada from cuentas_por_cobrar.devoluciones_de_venta d
           join cuentas_por_cobrar.certificaciones_fel c on c.id = d.certificacion_id
           join libro_de_ventas.documentos n on n.id = c.documento_de_libro_id where d.venta_id = $1`,
        [ventaId],
      ),
    ).toEqual([{ estado: 'anulado', descartada: true }]);
  });

  it('sin la nota, o con una nota por otro monto, no se registra', async () => {
    const { ventaId, lineaId } = await vender();

    const sinNota = await e.dueno.post(devolucionesDe(ventaId), diezDevueltos(lineaId, { nota: null }));
    const otroMonto = await e.dueno.post(devolucionesDe(ventaId), diezDevueltos(lineaId, { nota: nota('1000.00') }));

    expect(sinNota.cuerpo.error?.codigo).toBe('devolucion_de_venta_invalida');
    expect(otroMonto.cuerpo.error?.codigo).toBe('devolucion_de_venta_invalida');
  });
});
