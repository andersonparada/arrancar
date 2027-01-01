import { describe, expect, it } from 'vitest';
import { rangoGanado } from './historia-de-comisiones.js';

const SEMANA = { desde: '2027-06-21', hasta: '2027-06-27' };
const ganada = (ganadaDesde: string, ganadaHasta: string) => ({ ganadaDesde, ganadaHasta, ganadaEn: null });

describe('qué días se leen para el asueto de la comisión (PL-COM-d)', () => {
  it('la comisión de una semana llega hasta la siguiente', () => {
    expect(rangoGanado(SEMANA, [ganada(SEMANA.desde, SEMANA.hasta)]).hasta).toBe('2027-07-04');
  });

  it('la de todo el mes, hasta que este termina', () => {
    expect(rangoGanado(SEMANA, [ganada('2027-06-01', '2027-06-30')])).toEqual({
      desde: '2027-06-01',
      hasta: '2027-06-30',
    });
  });

  it('sin comisiones, hasta el fin de la planilla', () => {
    expect(rangoGanado(SEMANA, []).hasta).toBe(SEMANA.hasta);
  });
});
