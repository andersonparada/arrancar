/*
 * El recibo deja para embargos Q1,000. A y B piden Q700 cada una: A, la primera, retuvo Q700 y B, Q300.
 */
import { describe, expect, it } from 'vitest';
import { descuento } from '../calculo/embargos.soporte.js';
import type { ReciboMedido } from '../calculo/disputa-al-pagar.js';
import { loReasignable, type PedidoDeReasignacion } from './lo-reasignable.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';
import { lineaRetenida, ordenDeRetencion, paraMedir, recibo } from './retenciones.soporte.js';

const orden = (id: string, cuota: number, dia: string) =>
  paraMedir(descuento({ id, cuota, fechaDeNotificacion: `2026-01-${dia}` }));
const A = orden('a', 70_000, '10');
const B = orden('b', 70_000, '11');
const C = orden('c', 30_000, '12');

function deMilQuetzales(pidieron: Record<string, number>): ReciboMedido {
  const base = recibo('octubre', pidieron);
  const bases = Object.fromEntries(Object.keys(base.datos.bases).map((llave) => [llave, 100_000]));
  const parametros = { ...(base.datos.parametros as object), embargoComunMaxPct: '100' };
  const margen = { ...base.datos.margen, disponible: 100_000 };
  return { ...base, datos: { ...base.datos, bases, parametros, margen } };
}

function persona(cambios: Partial<LineaRetenida> = {}, ordenes = [A, B]): RetencionesDeUnaPersona {
  const linea = lineaRetenida('octubre', { descuentoId: 'a', monto: 70_000, ...cambios });
  const pidieron = Object.fromEntries(ordenes.map(({ descuento: d }) => [d.id, d.cuota!]));
  return {
    lineas: [linea],
    ordenes: new Map(ordenes.map(({ descuento: d }) => [d.id, ordenDeRetencion({ descuentoId: d.id })])),
    recibos: new Map([['octubre', deMilQuetzales(pidieron)]]),
    paraMedir: new Map([['octubre', ordenes]]),
    devuelto: new Map(),
  };
}

const pedido = (cambios: Partial<PedidoDeReasignacion> = {}): PedidoDeReasignacion => ({
  lineaId: 'octubre',
  destinoId: 'b',
  nombradas: ['a', 'b'],
  siempre: false,
  topeDelDestino: null,
  yaDelDestino: 30_000,
  alimentosACedidos: false,
  ...cambios,
});

describe('lo reasignable', () => {
  it('a la favorecida le pasa lo que le faltó tomar', () => {
    expect(loReasignable(persona(), pedido())).toEqual({ maximo: 40_000 });
  });

  it('no pasa del total ni del mes que le faltan a la favorecida', () => {
    expect(loReasignable(persona(), pedido({ topeDelDestino: 25_000 }))).toEqual({ maximo: 25_000 });
    expect(loReasignable(persona(), pedido({ topeDelDestino: 10_000 }))).toEqual({ maximo: 10_000 });
  });

  it('lo ya pagado de la línea no se pasa', () => {
    expect(loReasignable(persona({ pagadoLibre: 50_000 }), pedido())).toEqual({ maximo: 20_000 });
  });

  it('una orden sin nombrar sigue en su lugar', () => {
    expect(loReasignable(persona({}, [A, B, C]), pedido())).toEqual({ maximo: 40_000 });
    const corta = persona({}, [A, orden('b', 50_000, '11'), C]);
    expect(loReasignable(corta, pedido())).toEqual({ maximo: 20_000 });
  });

  it('no se pasa si la favorecida no corrió, tras el cese o de alimentos a común', () => {
    expect(loReasignable(persona({}, [A]), pedido())).toEqual({ impedimento: 'destino_no_corrio' });
    expect(loReasignable(persona({ trasElCese: true }), pedido())).toEqual({ impedimento: 'tras_el_cese' });
    expect(loReasignable(persona(), pedido({ alimentosACedidos: true }))).toEqual({
      impedimento: 'alimentos_a_comun',
    });
  });

  it('sin la medición del recibo no se pasa', () => {
    const sinRecibo = { ...persona(), recibos: new Map() };
    expect(loReasignable(sinRecibo, pedido())).toEqual({ impedimento: 'sin_medicion' });
  });
});
