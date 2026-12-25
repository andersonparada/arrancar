/**
 * CXC-DG-G: anular un pago hecho con el dinero guardado lo devuelve el mismo día, reaplicarlo vuelve a mirar el umbral y
 * las lecturas dicen de dónde salió el efectivo.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { consultar } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { guardadoAl, viajarA } from './soporte/escenario-de-dinero-guardado.js';
import {
  cobrarDeContado,
  PAGAR_CON_LO_GUARDADO,
  PAGOS,
  pagosYSalidas,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
} from './soporte/escenario-de-pago-con-lo-guardado.js';

const LEYENDA = 'Del dinero guardado de las ventas';
const entorno = usarEntornoApi();
let e: EscenarioDePagoConLoGuardado;

const efectivo = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;
const cuantos = () => pagosYSalidas(e.cuenta.empresaId);
const anular = (id: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(`${PAGOS}/${id}/anular`, { motivo: 'Se equivocó de factura', ...cambios });

async function pagado(cuerpo: Record<string, unknown>): Promise<{ id: string }> {
  const respuesta = await e.dueno.post(PAGAR_CON_LO_GUARDADO, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

beforeAll(async () => {
  e = await prepararPagoConLoGuardado(entorno, { nombre: 'PagoAnulado', desde: '2026-12-01' });
  await viajarA('2026-12-05', [e.dueno]);
  await cobrarDeContado(e, 100_000);
  await viajarA('2026-12-10', [e.dueno]);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('anular un pago hecho con el dinero guardado', () => {
  it('devuelve el dinero hoy, solo hoy y una sola vez, y la factura se puede volver a pagar', async () => {
    const factura = await e.factura('3360.00');
    const pedido = pedidoDePago(factura, '3360.00');
    const pago = await pagado(pedido);
    await viajarA('2026-12-15', [e.dueno]);
    const antes = await cuantos();

    const atrasada = await anular(pago.id, { fecha: '2026-12-12' });
    expect(atrasada.cuerpo.error.codigo, JSON.stringify(atrasada.cuerpo)).toBe('anulacion_de_lo_guardado_es_hoy');
    expect(await cuantos()).toEqual(antes);
    const dobles = await Promise.all([anular(pago.id), anular(pago.id)]);

    expect(dobles.map(({ estado }) => estado).sort()).toEqual([200, 422]);
    expect(await efectivo('2026-12-14')).toBe('96640.00');
    expect(await efectivo('2026-12-15')).toBe('100000.00');
    const repetido = await e.dueno.post(PAGAR_CON_LO_GUARDADO, pedido);
    expect(repetido.cuerpo.error.codigo).toBe('pago_repetido_ya_anulado');
    await pagado(pedidoDePago(factura, '3360.00'));
    expect(await cuantos()).toEqual(antes);
    const [rastro] = await consultar<{ anterior: { delDineroGuardado: boolean } }>(
      `select anterior from core.auditoria where recurso = 'cuentas-por-pagar.pagos' and registro_id = $1`,
      [pago.id],
    );
    expect(rastro!.anterior.delDineroGuardado).toBe(true);
  });

  it('si lo que salió no coincide con el pago, no anula nada', async () => {
    const pago = await pagado(pedidoDePago(await e.factura('200.00'), '200.00'));
    await consultar('update cuentas_por_cobrar.salidas_de_valores set efectivo = 199 where pago_de_proveedor_id = $1', [
      pago.id,
    ]);
    const antes = await cuantos();

    const respuesta = await anular(pago.id);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('salida_del_pago_no_coincide');
    expect(await cuantos()).toEqual(antes);
  });

  it('el comprobante, la ficha, la lista y los reportes dicen de dónde salió', async () => {
    // R9 por mes solo lista al proveedor que llega al umbral: dos facturas menores que juntas llegan.
    const primera = await e.factura('20000.00');
    const segunda = await e.factura('20000.00', { proveedorId: primera.proveedorId });
    const excepcion = { motivoSinBancarizar: 'El proveedor no tiene cuenta' };
    await pagado(pedidoDePago(primera, '20000.00'));
    const pago = await pagado(pedidoDePago(segunda, '10000.00', excepcion));

    const comprobante = (await e.dueno.get(`${PAGOS}/${pago.id}/comprobante`)).cuerpo;
    const ficha = (await e.dueno.get(`${PAGOS}/${pago.id}`)).cuerpo;
    const lista = (await e.dueno.get(PAGOS)).cuerpo;
    const reportes = '/api/cuentas-por-pagar/reportes';
    const bancarizacion = await e.dueno.get(`${reportes}/bancarizacion?desde=2026-12&hasta=2026-12`);
    const realizados = await e.dueno.get(`${reportes}/pagos?desde=2026-12-01&hasta=2026-12-31`);

    expect(comprobante.leyendas).toContain(`${LEYENDA}.`);
    expect(comprobante.firmas.entrega).toEqual({ rotulo: 'Entregado por (empresa)', nombre: null });
    expect(ficha.delDineroGuardado).toBe(true);
    expect(lista.elementos.find(({ id }: { id: string }) => id === pago.id).delDineroGuardado).toBe(true);
    expect(JSON.stringify(bancarizacion.cuerpo)).toContain(LEYENDA);
    expect(JSON.stringify(realizados.cuerpo)).toContain(LEYENDA);
  });
});

describe('reaplicar un pago en efectivo', () => {
  const reaplicar = (id: string, cargoId: string, monto: string) =>
    e.dueno.post(`${PAGOS}/${id}/reaplicar`, { motivo: 'Era otra factura', aplicaciones: [{ cargoId, monto }] });

  it('a otra factura del proveedor no toca lo guardado, y a una que llega al umbral se rechaza', async () => {
    const primera = await e.factura('1500.00');
    const de = { proveedorId: primera.proveedorId };
    const segunda = await e.factura('1500.00', de);
    const grande = await e.factura('35000.00', de);
    const pago = await pagado(pedidoDePago(primera, '1000.00'));
    const antes = { guardado: await efectivo('2026-12-15'), cuantos: await cuantos() };

    const alUmbral = await reaplicar(pago.id, grande.cargoId, '1000.00');
    expect(alUmbral.cuerpo.error.codigo, JSON.stringify(alUmbral.cuerpo)).toBe('reaplicacion_sobre_el_umbral');
    const cambiado = await reaplicar(pago.id, segunda.cargoId, '1000.00');

    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);
    expect({ guardado: await efectivo('2026-12-15'), cuantos: await cuantos() }).toEqual(antes);
  });

  it('con Q20,000 ya pagados en el mes no los cuenta dos veces', async () => {
    const primera = await e.factura('20000.00');
    const segunda = await e.factura('20000.00', { proveedorId: primera.proveedorId });
    const pago = await pagado(pedidoDePago(primera, '20000.00'));

    const cambiado = await reaplicar(pago.id, segunda.cargoId, '20000.00');

    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);
  });
});
