import { describe, expect, it } from 'vitest';
import { FierroDelAnimalInvalido } from './errores-de-animales.js';
import { fierroDelAnimalValido } from './fierro-del-animal.js';
import {
  AreteInvalido,
  AreteObligatorio,
  DiioInvalido,
  identificacionValida,
  normalizarArete,
} from './identificacion-del-animal.js';
import { PROPIEDAD_PROPIA, PorcentajeInvalido, PropietarioObligatorio, propiedadValida } from './propiedad.js';

const bovino = { origen: 'compra', especie: 'bovino', nombre: 'Lola' } as const;

describe('la identificación del animal', () => {
  it('normaliza el arete a mayúsculas', () => {
    expect(normalizarArete(' a-123 ')).toBe('A-123');
    expect(identificacionValida({ arete: 'a1', diio: null }, bovino)).toEqual({ arete: 'A1', diio: null });
  });

  it('exige arete salvo en las crías nacidas en la finca', () => {
    const sinArete = { arete: null, diio: null };

    expect(() => identificacionValida(sinArete, bovino)).toThrow(AreteObligatorio);
    expect(identificacionValida(sinArete, { ...bovino, origen: 'nacimiento' }).arete).toBeNull();
  });

  it.each(['equino', 'asnal', 'mular'] as const)('en %s basta el nombre', (especie) => {
    const sinArete = { arete: null, diio: null };

    expect(identificacionValida(sinArete, { origen: 'compra', especie, nombre: 'Canelo' }).arete).toBeNull();
    expect(() => identificacionValida(sinArete, { origen: 'compra', especie, nombre: null })).toThrow(
      'Escriba el arete o el nombre del animal.',
    );
  });

  it('rechaza formas inválidas', () => {
    expect(() => identificacionValida({ arete: 'a b', diio: null }, bovino)).toThrow(AreteInvalido);
    expect(() => identificacionValida({ arete: 'A1', diio: '12' }, bovino)).toThrow(DiioInvalido);
  });
});

describe('el fierro del animal', () => {
  it('acepta uno del catálogo o uno ajeno, no los dos', () => {
    expect(fierroDelAnimalValido({ fierroId: 'x', fierroAjeno: null }, true).fierroId).toBe('x');
    expect(fierroDelAnimalValido({ fierroId: null, fierroAjeno: ' Z ' }, true).fierroAjeno).toBe('Z');
    expect(() => fierroDelAnimalValido({ fierroId: 'x', fierroAjeno: 'Z' }, true)).toThrow(FierroDelAnimalInvalido);
    expect(() => fierroDelAnimalValido({ fierroId: null, fierroAjeno: null }, true)).toThrow(FierroDelAnimalInvalido);
  });
});

describe('la propiedad del animal', () => {
  const tercero = { propiedad: 'de_tercero' as const, propietarioId: null, propietario: null, porcentajePropio: null };

  it('lo propio no lleva propietario', () => {
    expect(propiedadValida({ ...PROPIEDAD_PROPIA, propietario: 'X' })).toEqual(PROPIEDAD_PROPIA);
  });

  it('lo de un tercero pide propietario y no admite porcentaje', () => {
    expect(() => propiedadValida(tercero)).toThrow(PropietarioObligatorio);
    expect(() => propiedadValida({ ...tercero, propietario: 'Juan', porcentajePropio: '50' })).toThrow(
      PorcentajeInvalido,
    );
  });

  it('en sociedad pide un porcentaje entre 0.01 y 99.99', () => {
    const sociedad = { ...tercero, propiedad: 'en_sociedad' as const, propietario: 'Juan' };
    expect(() => propiedadValida(sociedad)).toThrow(PorcentajeInvalido);
    expect(() => propiedadValida({ ...sociedad, porcentajePropio: '100' })).toThrow(PorcentajeInvalido);
    expect(propiedadValida({ ...sociedad, porcentajePropio: '50' }).porcentajePropio).toBe('50');
  });
});
