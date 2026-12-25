import { describe, expect, it } from 'vitest';
import { exigirInicioDeJornales } from './inicio-de-jornales.js';

describe('desde cuándo salen los jornales de Planilla', () => {
  it('rechaza un inicio dentro de una planilla aprobada y dice desde cuándo sí', () => {
    expect(() => exigirInicioDeJornales('2027-01-15', '2027-01-15')).toThrow('el 16/01/2027 o una fecha posterior');
    expect(() => exigirInicioDeJornales('2026-12-01', '2026-12-31')).toThrow('el 01/01/2027');
  });

  it('acepta el día siguiente, sin planillas aprobadas o sin fecha', () => {
    expect(() => exigirInicioDeJornales('2027-01-16', '2027-01-15')).not.toThrow();
    expect(() => exigirInicioDeJornales('2026-01-01', null)).not.toThrow();
    expect(() => exigirInicioDeJornales(null, '2027-01-15')).not.toThrow();
  });
});
