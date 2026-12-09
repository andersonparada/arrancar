import { describe, expect, it } from 'vitest';
import { ClaseDeCicloNoAdmitida } from './errores-de-ciclos.js';
import { clasesDeCicloDelCultivo, exigirClaseAdmitida, usoAdmiteLaClase } from './reglas-de-clase.js';

describe('clasesDeCicloDelCultivo', () => {
  it('el cultivo anual solo admite ciclos anuales', () => {
    expect(clasesDeCicloDelCultivo({ clase: 'anual', tratamientoDeSiembra: null })).toEqual(['anual']);
  });

  it('una planta que dura, tratada como plantación, admite formación y campaña', () => {
    expect(clasesDeCicloDelCultivo({ clase: 'permanente', tratamientoDeSiembra: 'plantacion' })).toEqual([
      'formacion',
      'campana',
    ]);
  });

  it('la papaya como ciclo productivo admite solo el productivo', () => {
    expect(clasesDeCicloDelCultivo({ clase: 'semipermanente', tratamientoDeSiembra: 'ciclo_productivo' })).toEqual([
      'productivo',
    ]);
  });
});

describe('exigirClaseAdmitida', () => {
  it('rechaza un ciclo productivo en un cultivo tratado como plantación', () => {
    expect(() =>
      exigirClaseAdmitida('productivo', { clase: 'permanente', tratamientoDeSiembra: 'plantacion' }),
    ).toThrow(ClaseDeCicloNoAdmitida);
  });

  it('rechaza una formación en un cultivo anual', () => {
    expect(() => exigirClaseAdmitida('formacion', { clase: 'anual', tratamientoDeSiembra: null })).toThrow(
      ClaseDeCicloNoAdmitida,
    );
  });
});

describe('usoAdmiteLaClase', () => {
  it('el ciclo anual pide uso de cultivo anual', () => {
    expect(usoAdmiteLaClase('cultivo_anual', 'anual')).toBe(true);
    expect(usoAdmiteLaClase('cultivo_permanente', 'anual')).toBe(false);
  });

  it('el ciclo productivo admite los dos usos de cultivo y ningún otro', () => {
    expect(usoAdmiteLaClase('cultivo_anual', 'productivo')).toBe(true);
    expect(usoAdmiteLaClase('cultivo_permanente', 'productivo')).toBe(true);
    expect(usoAdmiteLaClase('pastoreo', 'productivo')).toBe(false);
    expect(usoAdmiteLaClase(null, 'productivo')).toBe(false);
  });
});
