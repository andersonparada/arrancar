import { describe, expect, it } from 'vitest';
import { exigirPeriodoDeBono14, fechaDePagoDelBono14, PeriodoDeBono14Invalido } from './bono-14.js';

describe('Bono 14: período y fecha de pago', () => {
  it('propone el viernes 9 de julio de 2027', () => {
    expect(fechaDePagoDelBono14('2026-07-01', '2027-04-01')).toBe('2027-07-09');
  });

  it('propone hoy si la fecha ya pasó', () => {
    expect(fechaDePagoDelBono14('2026-07-01', '2027-07-20')).toBe('2027-07-20');
  });

  it('el período empieza un 1 de julio', () => {
    expect(() => exigirPeriodoDeBono14('2026-12-01')).toThrow(PeriodoDeBono14Invalido);
  });
});
