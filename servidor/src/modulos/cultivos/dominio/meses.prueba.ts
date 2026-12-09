import { describe, expect, it } from 'vitest';
import { desplazarMes, mesesEntre } from './meses.js';

describe('mesesEntre', () => {
  it('cuenta por año y mes, sin importar el día', () => {
    expect(mesesEntre('2026-05-20', '2027-02-01')).toBe(9);
    expect(mesesEntre('2026-05-31', '2026-05-01')).toBe(0);
    expect(mesesEntre('2027-02-01', '2026-05-20')).toBe(-9);
  });
});

describe('desplazarMes', () => {
  it('cruza el fin de año hacia adelante y hacia atrás', () => {
    expect(desplazarMes('2026-11-01', 3)).toBe('2027-02-01');
    expect(desplazarMes('2026-02-01', -3)).toBe('2025-11-01');
  });

  it('sin desplazamiento devuelve el primer día del mismo mes', () => {
    expect(desplazarMes('2026-07-01', 0)).toBe('2026-07-01');
  });
});
