import { describe, expect, it } from 'vitest';
import { fechaDeHoy } from './fecha-de-hoy';

describe('fecha de hoy', () => {
  it('escribe año, mes y día con dos dígitos', () => {
    expect(fechaDeHoy(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(fechaDeHoy(new Date(2026, 11, 14))).toBe('2026-12-14');
  });
});
