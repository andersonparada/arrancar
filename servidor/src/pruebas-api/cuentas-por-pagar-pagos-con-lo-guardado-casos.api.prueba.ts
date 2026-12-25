/**
 * CXC-DG-G, casos de §30.1 con cifras: retención, umbral con cheque previo, dos meses, conteos, saldo de fechas
 * intermedias y lo que se había anotado como «Otra cosa». El tiempo avanza de una prueba a la siguiente. Lo del pequeño
 * contribuyente del caso 5 está en las pruebas de bancarización del efectivo.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { guardadoAl, viajarA } from './soporte/escenario-de-dinero-guardado.js';
import {
  cobrarDeContado,
  dejarGuardado,
  PAGAR_CON_LO_GUARDADO,
  PAGOS,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
  type FacturaPorPagar,
} from './soporte/escenario-de-pago-con-lo-guardado.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const CONTEOS = `/api/${P}/conteos-de-valores`;
const MOTIVO = { motivoSinBancarizar: 'El proveedor no tiene cuenta' };
const entorno = usarEntornoApi();
let e: EscenarioDePagoConLoGuardado;
let chequeraId: string;
let deDosMeses: [FacturaPorPagar, FacturaPorPagar];
let hoy = '2026-12-05';

const efectivo = async (fecha = hoy) => (await guardadoAl(e, fecha)).efectivo;
const viajar = async (fecha: string) => {
  hoy = fecha;
  await viajarA(fecha, [e.dueno, e.autoriza.cliente]);
};
const pagar = (factura: FacturaPorPagar, monto: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago(factura, monto, cambios));

async function pagado(factura: FacturaPorPagar, monto: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await pagar(factura, monto, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

async function rechazado(
  factura: FacturaPorPagar,
  monto: string,
  { codigo, ...cambios }: { codigo: string } & Record<string, unknown>,
) {
  const respuesta = await pagar(factura, monto, cambios);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
}

/** Una factura de Q11,200.00 de la que se retienen Q500.00 de ISR: se deben Q10,700.00. */
async function facturaConRetencion(): Promise<FacturaPorPagar> {
  const factura = await e.factura('11200.00', { emitida: '2026-12-01' });
  await consultar(
    'update cuentas_por_pagar.documentos set retenciones = 500, retenciones_en_quetzales = 500 where id = $1',
    [factura.cargoId],
  );
  return factura;
}

const retenidoEn = async ({ cargoId }: FacturaPorPagar) =>
  (
    await consultar<{ retenido: string }>(
      `select retencion_descontada::text as retenido from cuentas_por_pagar.aplicaciones_de_pagos
        where cargo_id = $1 and vigente order by creado_en, id`,
      [cargoId],
    )
  ).map(({ retenido }) => retenido);

beforeAll(async () => {
  e = await prepararPagoConLoGuardado(entorno, { nombre: 'PagoCasos', desde: '2026-12-01' });
  ({ chequeraId } = await cuentaConChequera(e.dueno, 'Cuenta de cheques', '100000.00'));
  deDosMeses = [
    await e.factura('29000.00', { emitida: '2026-12-01' }),
    await e.factura('29000.00', { emitida: '2026-12-01' }),
  ];
  await viajar('2026-12-05');
});

afterAll(() => {
  vi.useRealTimers();
});

describe('pagar con lo guardado: los casos con cifras', () => {
  it('10: con fecha intermedia solo sale lo que no se ha gastado después', async () => {
    const factura = await e.factura('3000.00', { emitida: '2026-12-01' });
    await cobrarDeContado(e, 5000);
    await viajar('2026-12-10');
    const salida = { destino: 'otro', entregadoA: 'Ana', motivo: 'Se necesitaba', efectivo: '4000.00' };
    expect((await e.dueno.post(SALIDAS, salida)).estado).toBe(201);
    const atrasado = { fecha: '2026-12-06', motivo: 'Se le dio ese día' };

    await rechazado(factura, '1000.01', { codigo: 'efectivo_guardado_insuficiente', ...atrasado });
    await pagado(factura, '1000.00', atrasado);

    expect(await efectivo()).toBe('0.00');
  });

  it('4: con retención se entrega el neto y lo retenido no se paga aquí', async () => {
    const factura = await facturaConRetencion();
    await dejarGuardado(e, 12_000, hoy);

    await rechazado(factura, '10700.01', { codigo: 'pago_mayor_que_el_saldo' });
    await pagado(factura, '10700.00');

    expect(await efectivo()).toBe('1300.00');
    expect(await retenidoEn(factura)).toEqual(['500.00']);
  });

  it('4b: con un abono, la retención se descuenta una sola vez', async () => {
    const factura = await facturaConRetencion();
    await dejarGuardado(e, 12_000, hoy);

    await pagado(factura, '5000.00');
    await rechazado(factura, '5700.01', { codigo: 'pago_mayor_que_el_saldo' });
    await pagado(factura, '5700.00');

    expect(await retenidoEn(factura)).toEqual(['500.00', '0.00']);
    expect(await efectivo()).toBe('1300.00');
  });

  it('5: con un cheque de Q18,000.00 en el mes, el efectivo llega a Q11,999.99 sin excepción', async () => {
    const primera = await e.factura('18000.00', { emitida: '2026-12-01' });
    const segunda = await e.factura('15000.00', { emitida: '2026-12-01', proveedorId: primera.proveedorId });
    const cheque = await e.dueno.post(PAGOS, {
      ...{ forma: 'cheque', proveedorId: primera.proveedorId, chequeraId },
      aplicaciones: [{ cargoId: primera.cargoId, monto: '18000.00' }],
    });
    expect(cheque.estado, JSON.stringify(cheque.cuerpo)).toBe(201);
    await dejarGuardado(e, 20_000, hoy);

    await rechazado(segunda, '12000.00', { codigo: 'motivo_sin_bancarizar_obligatorio' });
    await pagado(segunda, '11999.99');
    await rechazado(segunda, '0.01', { codigo: 'motivo_sin_bancarizar_obligatorio' });
    await pagado(segunda, '0.01', MOTIVO);

    const reporte = await e.dueno.get(
      `/api/cuentas-por-pagar/reportes/bancarizacion?proveedorId=${primera.proveedorId}`,
    );
    expect(reporte.cuerpo.meses).toEqual([expect.objectContaining({ sumaDelMes: '30000.00', efectivo: '12000.00' })]);
  });

  it('9: el faltante sin ajustar se paga hoy y el nuevo conteo cuadra', async () => {
    const factura = await e.factura('3360.00', { emitida: '2026-12-01' });
    await dejarGuardado(e, 10_000, hoy);
    const diferencia = async () => {
      const conteo = await e.dueno.post(CONTEOS, { efectivo: '6640.00' });
      return (await e.dueno.get(`${CONTEOS}/${conteo.cuerpo.id}`)).cuerpo.diferencia;
    };
    expect(await diferencia()).toBe('-3360.00');

    await pagado(factura, '3360.00');

    expect(await diferencia()).toBe('0.00');
  });

  it('12: lo anotado como «Otra cosa» se anula y se paga como lo que es', async () => {
    const factura = await e.factura('3360.00', { emitida: '2026-12-01' });
    await dejarGuardado(e, 10_000, hoy);
    const otra = { destino: 'otro', entregadoA: 'Ana', motivo: 'Factura de insumos', efectivo: '3360.00' };
    const salida = await e.dueno.post(SALIDAS, otra);
    expect((await e.dueno.post(`${SALIDAS}/${salida.cuerpo.id}/anular`, { motivo: 'Era un pago' })).estado).toBe(200);

    await pagado(factura, '3360.00');

    expect(await efectivo()).toBe('6640.00');
    await rechazado(factura, '0.01', { codigo: 'pago_mayor_que_el_saldo' });
  });

  it('8: con un conteo el 12, se rechaza la fecha 11 y pasa la del 12', async () => {
    const factura = await e.factura('100.00', { emitida: '2026-12-01' });
    await viajar('2026-12-12');
    await dejarGuardado(e, 1000, hoy);
    expect((await e.dueno.post(CONTEOS, { efectivo: '1000.00' })).estado).toBe(201);
    await viajar('2026-12-13');

    await rechazado(factura, '100.00', { codigo: 'dinero_ya_contado', fecha: '2026-12-11', motivo: 'Antes' });
    const atrasado = await pagar(factura, '100.00', { fecha: '2026-12-11', motivo: 'Antes' });
    expect(atrasado.cuerpo.error.mensaje).toContain('Registre el pago con fecha de hoy');
    await pagado(factura, '100.00', { fecha: '2026-12-12', motivo: 'El día del conteo' });
  });

  it('6: dos facturas de Q29,000.00 pagadas el 31 de enero y el 1 de febrero pasan las dos', async () => {
    await viajar('2027-01-31');
    await dejarGuardado(e, 60_000, hoy);
    await pagado(deDosMeses[0], '29000.00');
    await viajar('2027-02-01');

    await pagado(deDosMeses[1], '29000.00');

    expect(await efectivo()).toBe('2000.00');
  });
});
