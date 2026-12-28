import { describe, expect, it } from 'vitest';
import { estaEnRetiro, fechaDeRetiro, retiroMasLargo, retirosDeLaAplicacion } from './retiro.js';

describe('retiro', () => {
  it('suma los días a la fecha de la aplicación y sin días no hay retiro', () => {
    expect(fechaDeRetiro('2026-11-01', 28)).toBe('2026-11-29');
    expect(fechaDeRetiro('2026-12-20', 15)).toBe('2027-01-04');
    expect(fechaDeRetiro('2026-11-01', 0)).toBeNull();
  });

  it('calcula el retiro de leche y de carne por separado', () => {
    expect(retirosDeLaAplicacion('2026-11-01', { leche: 3, carne: 0 })).toEqual({
      retiroDeLecheHasta: '2026-11-04',
      retiroDeCarneHasta: null,
      retiroDeHuevosHasta: null,
    });
  });

  it('toma el retiro que más dura e ignora los nulos', () => {
    expect(retiroMasLargo(['2026-11-10', null, '2026-12-01', '2026-11-30'])).toBe('2026-12-01');
    expect(retiroMasLargo([null, null])).toBeNull();
    expect(retiroMasLargo([])).toBeNull();
  });

  it('está en retiro hasta el último día inclusive', () => {
    expect(estaEnRetiro('2026-11-29', '2026-11-29')).toBe(true);
    expect(estaEnRetiro('2026-11-29', '2026-11-30')).toBe(false);
    expect(estaEnRetiro(null, '2026-11-30')).toBe(false);
  });
});
