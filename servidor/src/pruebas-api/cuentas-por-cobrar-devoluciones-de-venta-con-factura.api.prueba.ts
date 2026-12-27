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

/** La línea del libro de la factura de una venta: su documento y su concepto de ingreso. */
async function facturaEnElLibro(ventaId: string) {
  const [fila] = await comoPropietario<{ documento: string; concepto: string }>(
    `select d.id as documento, l.concepto_de_ingreso_id as concepto from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
       join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
       join libro_de_ventas.lineas_de_documento l on l.documento_id = d.id where v.id = $1`,
    [ventaId],
  );
  return fila!;
}

const datosDe = async (ventaId: string) =>
  (await e.dueno.get(`/api/cuentas-por-cobrar/ventas/${ventaId}/devolucion`)).cuerpo;

/** Sin autorización: lo que no se puede devolver se rechaza antes de pedirla. */
const devolverTodo = (ventaId: string, lineaId: string) =>
  e.dueno.post(
    devolucionesDe(ventaId),
    pedidoDeDevolucion([{ lineaId, cantidad: '100' }], {
      ...{ nota: nota('11200.00'), destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan' },
    }),
  );

describe('nunca se entrega más de lo que el cliente pagó', () => {
  it('una nota de crédito anotada a mano no se devuelve', async () => {
    const contado = { condicion: 'contado', pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }] };
    const { ventaId, lineaId } = await vender(contado);
    const { documento, concepto } = await facturaEnElLibro(ventaId);
    const manual = await e.dueno.post('/api/libro-de-ventas/documentos', {
      ...{ tipo: 'nota_de_credito', documentoAfectadoId: documento, clienteId: e.clienteId },
      ...{ serie: 'NCM', numero: '1', fechaEmision: HOY, destino: 'cuentas-por-cobrar' },
      lineas: [{ conceptoDeIngresoId: concepto, total: '1120.00' }],
    });
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);

    const datos = await datosDe(ventaId);
    const todo = await devolverTodo(ventaId, lineaId);

    expect(datos.maximoPorDevolver, JSON.stringify(datos)).toBe('10080.00');
    expect(todo.cuerpo.error?.codigo, JSON.stringify(todo.cuerpo)).toBe('devolucion_mayor_que_lo_pagado');
  });

  it('lo retenido se avisa aparte y no se entrega', async () => {
    const { ventaId, lineaId } = await vender();
    const { documento } = await facturaEnElLibro(ventaId);
    const retencion = await e.dueno.post('/api/libro-de-ventas/retenciones', {
      ...{ documentoId: documento, regla: 'iva_sector_publico', base: '1000.00', monto: '100.00' },
    });
    const cobro = await e.dueno.post('/api/cuentas-por-cobrar/cobros', {
      ...{ clienteId: e.clienteId, forma: 'solo_retenciones' },
      retenciones: [{ retencionId: retencion.cuerpo.resultado.id }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const datos = await datosDe(ventaId);
    const todo = await devolverTodo(ventaId, lineaId);
    const parte = await devolver(e, ventaId, diezDevueltos(lineaId));

    expect(datos, JSON.stringify(datos)).toMatchObject({ retenido: '100.00', maximoPorDevolver: '11100.00' });
    expect(todo.cuerpo.error?.codigo, JSON.stringify(todo.cuerpo)).toBe('devolucion_con_retencion');
    expect(parte.estado, JSON.stringify(parte.cuerpo)).toBe(201);
    expect(parte.cuerpo.avisos.join(' ')).toContain('retuvo Q100.00');
    expect(parte.cuerpo.fechaDeLaNota).toBe(HOY);
  });
});
