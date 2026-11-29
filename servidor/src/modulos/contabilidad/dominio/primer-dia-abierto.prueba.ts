import { describe, expect, it } from 'vitest';
import { primerDiaAbiertoDesde } from './primer-dia-abierto.js';

describe('primer día abierto', () => {
  it('con el mes abierto es la misma fecha', () => {
    expect(primerDiaAbiertoDesde('2026-03-10', new Set(['2026-02']))).toBe('2026-03-10');
  });

  it('con el mes cerrado es el primer día del siguiente mes abierto', () => {
    expect(primerDiaAbiertoDesde('2026-03-10', new Set(['2026-03']))).toBe('2026-04-01');
    expect(primerDiaAbiertoDesde('2026-03-10', new Set(['2026-03', '2026-04', '2026-05']))).toBe('2026-06-01');
  });

  it('pasa de un ejercicio al siguiente', () => {
    const cerrados = new Set(['2026-11', '2026-12']);

    expect(primerDiaAbiertoDesde('2026-11-30', cerrados)).toBe('2027-01-01');
  });

  it('un mes cerrado más adelante no afecta a una fecha anterior abierta', () => {
    expect(primerDiaAbiertoDesde('2026-03-10', new Set(['2026-05']))).toBe('2026-03-10');
  });
});
