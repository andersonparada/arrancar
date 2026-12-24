import { describe, expect, it } from 'vitest';
import {
  exigirNoAntesDeSusPagos,
  RetiroAnuladoAntesQueSusPagos,
  ultimaAnulacionEnOtroMes,
} from './anulaciones-encadenadas.js';

describe('los pagos de un retiro anulados en otro mes', () => {
  it('sin anulaciones, o anulados en su mes, no obligan a nada', () => {
    expect(
      ultimaAnulacionEnOtroMes([
        { fecha: '2026-01-15', fechaDeAnulacion: null },
        { fecha: '2026-01-15', fechaDeAnulacion: '2026-01-31' },
      ]),
    ).toBeNull();
  });

  it('da la última anulación de los que cambiaron de mes, aunque cambie el año', () => {
    expect(
      ultimaAnulacionEnOtroMes([
        { fecha: '2026-12-31', fechaDeAnulacion: '2027-01-10' },
        { fecha: '2026-12-15', fechaDeAnulacion: '2027-02-02' },
        { fecha: '2027-03-01', fechaDeAnulacion: '2027-03-20' },
      ]),
    ).toBe('2027-02-02');
  });

  it('el mismo mes de otro año es otro mes', () => {
    expect(ultimaAnulacionEnOtroMes([{ fecha: '2026-01-15', fechaDeAnulacion: '2027-01-15' }])).toBe('2027-01-15');
  });

  it('el retiro no se anula antes que sus pagos', () => {
    expect(() => exigirNoAntesDeSusPagos('2027-01-09', '2027-01-10')).toThrow(RetiroAnuladoAntesQueSusPagos);
    expect(() => exigirNoAntesDeSusPagos('2027-01-10', '2027-01-10')).not.toThrow();
  });
});
