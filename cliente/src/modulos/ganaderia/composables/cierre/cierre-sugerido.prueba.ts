import { describe, expect, it } from 'vitest';
import { cierreSugerido, fechaDeHoy } from './cierre-sugerido';

describe('cierreSugerido', () => {
  it('propone el 30-06 desde el 1 de julio y el 31-12 desde el 1 de enero', () => {
    expect(cierreSugerido('2026-07-01', null)).toBe('2026-06-30');
    expect(cierreSugerido('2026-12-14', null)).toBe('2026-06-30');
    expect(cierreSugerido('2027-01-01', '2026-06-30')).toBe('2026-12-31');
  });

  it('no propone el corte del día mismo ni uno ya cerrado', () => {
    expect(cierreSugerido('2026-06-30', '2025-12-31')).toBeNull();
    expect(cierreSugerido('2026-07-10', '2026-06-30')).toBeNull();
    expect(cierreSugerido('2026-07-10', '2026-09-30')).toBeNull();
  });

  it('antes del 30-06 propone el 31-12 del año anterior si no está cerrado', () => {
    expect(cierreSugerido('2026-03-10', '2025-06-30')).toBe('2025-12-31');
    expect(cierreSugerido('2026-03-10', '2025-12-31')).toBeNull();
  });

  it('da la fecha de hoy con ceros', () => {
    expect(fechaDeHoy(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('cierreSugerido y el inicio de la empresa', () => {
  it('no sugiere un corte anterior al inicio', () => {
    expect(cierreSugerido('2026-12-28', null, '2026-12-01')).toBeNull();
    expect(cierreSugerido('2027-01-05', null, '2026-12-01')).toBe('2026-12-31');
    expect(cierreSugerido('2027-01-05', null, null)).toBe('2026-12-31');
  });
});
