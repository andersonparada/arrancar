import { describe, expect, it } from 'vitest';
import { contado, DIAS, MESES } from './formatos-de-reporte.js';

describe('los días y los meses del encabezado (3C8)', () => {
  it('van en singular cuando es uno', () => {
    expect([contado(1, DIAS), contado(2, DIAS), contado(1, MESES), contado(6, MESES)]).toEqual([
      '1 día',
      '2 días',
      '1 mes',
      '6 meses',
    ]);
  });
});
