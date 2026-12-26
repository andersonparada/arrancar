import { describe, expect, it } from 'vitest';
import { resolucionesQueLiberan, type ResolucionQueSeOfrece } from './resolucion-que-libera.js';

const LINEA = { descuentoId: 'orden', trasElCese: false, fechaDeDevengo: '2026-12-07' };

const resolucion = (id: string, cambios: Partial<ResolucionQueSeOfrece> = {}): ResolucionQueSeOfrece => ({
  id,
  descuentoId: 'orden',
  tipo: 'sobre_lo_retenido',
  destinoDeLoRetenido: 'entregar_al_acreedor',
  recibidaEl: '2026-12-10',
  anulada: false,
  favoreceAEsta: null,
  otrasOrdenes: [],
  ...cambios,
});

describe('resoluciones que sirven para liberar', () => {
  it('ni la de no pagar ni la anterior a ella: solo la posterior', () => {
    const todas = [
      resolucion('antes'),
      resolucion('no-pagar', { tipo: 'no_pagar', destinoDeLoRetenido: null, recibidaEl: '2026-12-18' }),
      resolucion('despues', { recibidaEl: '2026-12-21' }),
    ];
    expect(resolucionesQueLiberan(todas, LINEA)).toEqual(['despues']);
  });

  it('las anuladas y las que mandan devolver no sirven', () => {
    const todas = [
      resolucion('anulada', { anulada: true }),
      resolucion('devolver', { destinoDeLoRetenido: 'devolver_al_trabajador' }),
    ];
    expect(resolucionesQueLiberan(todas, LINEA)).toEqual([]);
  });

  it('si nombra órdenes, debe favorecer a la de la línea', () => {
    const nombra = (favorecida: boolean) =>
      resolucion(`favorecida-${favorecida}`, {
        descuentoId: 'otra',
        otrasOrdenes: [{ descuentoId: 'orden', favorecida }],
      });
    expect(resolucionesQueLiberan([nombra(false), nombra(true)], LINEA)).toEqual(['favorecida-true']);
  });

  it('tras el cese debe decir a quién va y haberse recibido desde el devengo', () => {
    const todas = [
      resolucion('sin-destino', { destinoDeLoRetenido: null }),
      resolucion('vieja', { recibidaEl: '2026-12-01' }),
      resolucion('buena'),
    ];
    expect(resolucionesQueLiberan(todas, { ...LINEA, trasElCese: true })).toEqual(['buena']);
  });
});
