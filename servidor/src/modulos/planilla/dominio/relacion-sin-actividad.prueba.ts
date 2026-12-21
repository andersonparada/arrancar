import { describe, expect, it } from 'vitest';
import { relacionSinActividad } from './relacion-sin-actividad.js';

const contexto = { hoy: '2026-12-15', diasSinActividad: 30 };

describe('relación sin actividad', () => {
  it('el jornal sin novedades en más de 30 días avisa', () => {
    const relacion = { tipoDePago: 'jornal' as const, fechaDeInicio: '2026-01-01', ultimaNovedad: '2026-10-01' };

    expect(relacionSinActividad(relacion, contexto)).toBe(true);
  });

  it('con una novedad reciente no avisa, y quien cobra sueldo nunca avisa', () => {
    const reciente = { tipoDePago: 'destajo' as const, fechaDeInicio: '2026-01-01', ultimaNovedad: '2026-12-10' };
    const sueldo = { tipoDePago: 'sueldo' as const, fechaDeInicio: '2020-01-01', ultimaNovedad: null };

    expect(relacionSinActividad(reciente, contexto)).toBe(false);
    expect(relacionSinActividad(sueldo, contexto)).toBe(false);
  });

  it('sin novedades cuenta desde el inicio de la relación', () => {
    const relacion = { tipoDePago: 'mixto' as const, fechaDeInicio: '2026-12-01', ultimaNovedad: null };

    expect(relacionSinActividad(relacion, contexto)).toBe(false);
    expect(relacionSinActividad({ ...relacion, fechaDeInicio: '2026-10-01' }, contexto)).toBe(true);
  });
});
