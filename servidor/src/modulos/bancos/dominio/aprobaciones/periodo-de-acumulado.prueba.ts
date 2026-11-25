import { describe, expect, it } from 'vitest';
import { periodoDeAcumulado } from './periodo-de-acumulado.js';

describe('periodoDeAcumulado', () => {
  it('por día es la misma fecha', () => {
    expect(periodoDeAcumulado('2026-11-24', 'dia')).toEqual({ desde: '2026-11-24', hasta: '2026-11-24' });
  });

  it('sin acumular no hay período', () => {
    expect(periodoDeAcumulado('2026-11-24', 'no')).toBeNull();
  });

  it('por semana ISO va de lunes a domingo (un martes)', () => {
    expect(periodoDeAcumulado('2026-11-24', 'semana')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
  });

  it('un lunes abre su semana y un domingo la cierra', () => {
    expect(periodoDeAcumulado('2026-11-23', 'semana')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
    expect(periodoDeAcumulado('2026-11-29', 'semana')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
  });

  it('la semana cruza el cambio de mes y de año', () => {
    expect(periodoDeAcumulado('2026-12-31', 'semana')).toEqual({ desde: '2026-12-28', hasta: '2027-01-03' });
    expect(periodoDeAcumulado('2026-03-01', 'semana')).toEqual({ desde: '2026-02-23', hasta: '2026-03-01' });
  });
});
