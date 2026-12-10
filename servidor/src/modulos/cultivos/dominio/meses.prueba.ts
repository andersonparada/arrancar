import { describe, expect, it } from 'vitest';
import { desplazarMes, diasDelMes, diasEnElMes, mesesEntre, ultimoDiaDelMes } from './meses.js';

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

describe('ultimoDiaDelMes y diasDelMes', () => {
  it('conoce los meses cortos, largos y el bisiesto', () => {
    expect(ultimoDiaDelMes('2026-02-10')).toBe('2026-02-28');
    expect(ultimoDiaDelMes('2028-02-01')).toBe('2028-02-29');
    expect(ultimoDiaDelMes('2026-12-05')).toBe('2026-12-31');
    expect(diasDelMes('2026-04-01')).toBe(30);
    expect(diasDelMes('2026-07-01')).toBe(31);
  });
});

describe('diasEnElMes', () => {
  it('cuenta el primer y el último día vigentes', () => {
    expect(diasEnElMes('2026-06-01', { desde: '2026-06-16', hasta: null })).toBe(15);
    expect(diasEnElMes('2026-06-01', { desde: '2026-01-01', hasta: '2026-06-10' })).toBe(10);
    expect(diasEnElMes('2026-06-01', { desde: '2026-01-01', hasta: null })).toBe(30);
  });

  it('es cero si la vigencia no toca el mes', () => {
    expect(diasEnElMes('2026-06-01', { desde: '2026-07-01', hasta: null })).toBe(0);
    expect(diasEnElMes('2026-06-01', { desde: '2026-01-01', hasta: '2026-05-31' })).toBe(0);
  });
});
