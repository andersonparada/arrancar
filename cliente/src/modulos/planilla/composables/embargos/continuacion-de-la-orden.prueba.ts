import { describe, expect, it } from 'vitest';
import { camposDeLaContinuacion, opcionesDeContinuacion, preguntaDeContinuacion } from './continuacion-de-la-orden';

const orden = {
  descuentoId: 'a',
  expediente: '01-2026',
  fechaDeNotificacion: '2026-01-10',
  resolucionRecibidaEl: '2026-03-04',
  puedeContinuarse: true,
};

describe('continuación de una orden', () => {
  it('pregunta por el expediente y ofrece decir que no', () => {
    expect(preguntaDeContinuacion([orden])).toBe('¿Continúa a la orden 01-2026?');
    expect(opcionesDeContinuacion([orden]).map(({ valor }) => valor)).toEqual([null, 'a']);
  });

  it('conserva la fecha de la primera y deja el oficio hasta la resolución', () => {
    expect(camposDeLaContinuacion(orden)).toEqual({ fechaDeNotificacion: '2026-01-10', oficioHasta: '2026-03-04' });
  });

  it('no fija nada sin elección o con la anterior vigente', () => {
    const vacios = { fechaDeNotificacion: '', oficioHasta: '' };
    expect(camposDeLaContinuacion(undefined)).toEqual(vacios);
    expect(camposDeLaContinuacion({ ...orden, puedeContinuarse: false })).toEqual(vacios);
  });
});
