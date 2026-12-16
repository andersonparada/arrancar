import { describe, expect, it } from 'vitest';
import { entradaDelMes, mesAnteriorA, mesDesdeLaEntrada, nombreDelMes } from './mes-de-declaracion';

describe('mes de la declaración', () => {
  it('convierte el campo de mes en el primer día y rechaza lo incompleto', () => {
    expect(mesDesdeLaEntrada('2026-03')).toBe('2026-03-01');
    expect(mesDesdeLaEntrada('2026-13')).toBe('');
    expect(mesDesdeLaEntrada('')).toBe('');
    expect(mesDesdeLaEntrada('2026-03-01')).toBe('');
  });

  it('muestra el primer día en el campo de mes', () => {
    expect(entradaDelMes('2026-03-01')).toBe('2026-03');
  });

  it('calcula el mes anterior, también en enero', () => {
    expect(mesAnteriorA('2026-03-15')).toBe('2026-02-01');
    expect(mesAnteriorA('2027-01-02')).toBe('2026-12-01');
  });

  it('nombra el mes en español', () => {
    expect(nombreDelMes('2026-02-01')).toBe('febrero de 2026');
    expect(nombreDelMes('2026-12-01')).toBe('diciembre de 2026');
  });
});
