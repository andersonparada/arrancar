import { describe, expect, it } from 'vitest';
import { cierreDelPeriodoCerrado } from './periodos-de-prestacion.js';

describe('cierreDelPeriodoCerrado', () => {
  it('un pago de diciembre toca el período de aguinaldo que cerró el 30-11 del mismo año', () => {
    expect(cierreDelPeriodoCerrado('aguinaldo', '2026-12-15')).toBe('2026-11-30');
  });

  it('antes del 30-11 el período cerrado es el del año anterior; el 30-11 mismo ya pertenece al que cierra', () => {
    expect(cierreDelPeriodoCerrado('aguinaldo', '2026-07-01')).toBe('2025-11-30');
    expect(cierreDelPeriodoCerrado('aguinaldo', '2026-11-29')).toBe('2025-11-30');
    expect(cierreDelPeriodoCerrado('aguinaldo', '2026-11-30')).toBe('2026-11-30');
  });

  it('el Bono 14 cierra el 30-06', () => {
    expect(cierreDelPeriodoCerrado('bono_14', '2026-07-15')).toBe('2026-06-30');
    expect(cierreDelPeriodoCerrado('bono_14', '2026-03-31')).toBe('2025-06-30');
  });

  it('el Bono 14 pagado en la planilla que termina el 30-06 es del período que cierra ese día', () => {
    expect(cierreDelPeriodoCerrado('bono_14', '2026-06-30')).toBe('2026-06-30');
  });
});
