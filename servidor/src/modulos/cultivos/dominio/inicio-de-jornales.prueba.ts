import { describe, expect, it } from 'vitest';
import { exigirInicioDeJornales, exigirQueNoSeCuentenDosVeces } from './inicio-de-jornales.js';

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

describe('ningún jornal se cuenta dos veces', () => {
  const enCultivos = { ultimoDeCultivos: '2027-01-05', primeroDelDia: null };
  const enElDia = { ultimoDeCultivos: null, primeroDelDia: '2027-01-06' };

  it('no empieza en una fecha con jornales ya anotados en Cultivos y dice desde cuándo sí', () => {
    expect(() => exigirQueNoSeCuentenDosVeces('2027-01-04', enCultivos)).toThrow(
      'hasta el 05/01/2027. Si esos días ya se pagaron, ponga como inicio el 06/01/2027',
    );
    expect(() => exigirQueNoSeCuentenDosVeces('2027-01-05', enCultivos)).toThrow('06/01/2027');
    expect(() => exigirQueNoSeCuentenDosVeces('2027-01-06', enCultivos)).not.toThrow();
    expect(() => exigirQueNoSeCuentenDosVeces(null, enCultivos)).not.toThrow();
  });

  it('no deja días de la cuadrilla antes del inicio ni vuelve a Cultivos con ellos', () => {
    expect(() => exigirQueNoSeCuentenDosVeces('2027-01-07', enElDia)).toThrow('desde el 06/01/2027');
    expect(() => exigirQueNoSeCuentenDosVeces(null, enElDia)).toThrow('desde el 06/01/2027');
    expect(() => exigirQueNoSeCuentenDosVeces('2027-01-06', enElDia)).not.toThrow();
  });
});
