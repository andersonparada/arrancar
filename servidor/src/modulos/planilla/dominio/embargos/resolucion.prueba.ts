import { describe, expect, it } from 'vitest';
import { ordenaDevolver, resolucionValida, yaLevanta, type DatosDeResolucion } from './resolucion.js';

const levantamiento: DatosDeResolucion = {
  tipo: 'levantamiento',
  numero: null,
  fecha: '2026-03-10',
  recibidaEl: '2026-03-12',
  recibidaPor: 'Ana Pérez, oficina',
  dejaDeRetenerDesde: null,
  destinoDeLoRetenido: 'devolver_al_trabajador',
  firmeza: 'consta',
  montoAlcanzado: null,
  notas: null,
};

describe('la resolución del juzgado', () => {
  it('un levantamiento sin fecha deja de retener desde que se recibió', () => {
    const valida = resolucionValida(levantamiento, '2026-03-20');

    expect(valida.dejaDeRetenerDesde).toBe('2026-03-12');
    expect(ordenaDevolver(valida)).toBe(true);
  });

  it.each<[string, Partial<DatosDeResolucion>]>([
    ['recibida en el futuro', { recibidaEl: '2026-03-21' }],
    ['fechada después de recibirla', { fecha: '2026-03-13' }],
    ['levantamiento sin firmeza', { firmeza: null }],
    ['levantamiento sin destino', { destinoDeLoRetenido: null }],
    ['reparto con destino', { tipo: 'reparto', firmeza: null }],
    ['sobre lo retenido sin decirlo', { tipo: 'sobre_lo_retenido', firmeza: null, destinoDeLoRetenido: 'no_lo_dice' }],
    ['monto alcanzado fuera de una orden de no pagar', { montoAlcanzado: '10.00' }],
  ])('rechaza: %s', (_caso, cambios) => {
    expect(() => resolucionValida({ ...levantamiento, ...cambios }, '2026-03-20')).toThrow(
      expect.objectContaining({ codigo: 'resolucion_invalida' }),
    );
  });
});

describe('lo que levanta una orden', () => {
  it('solo el levantamiento, y desde la fecha que diga', () => {
    const desde = { tipo: 'levantamiento' as const, dejaDeRetenerDesde: '2026-03-20' };

    expect(yaLevanta(desde, '2026-03-20')).toBe(true);
    expect(yaLevanta(desde, '2026-03-19')).toBe(false);
    expect(yaLevanta({ tipo: 'reduccion_o_aclaracion', dejaDeRetenerDesde: null }, '2026-03-20')).toBe(false);
  });
});
