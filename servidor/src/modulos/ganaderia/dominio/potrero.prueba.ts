import { describe, expect, it } from 'vitest';
import { PotreroInvalido, validarPotrero, type DatosDePotrero } from './potrero.js';

const datos = (cambios: Partial<DatosDePotrero> = {}): DatosDePotrero => ({
  tipoDePasto: 'Brachiaria',
  fuenteDeAgua: 'Pozo',
  capacidadUa: '12.50',
  diasDeDescanso: 30,
  observaciones: null,
  ...cambios,
});

describe('potrero', () => {
  it('acepta datos completos y también vacíos', () => {
    expect(validarPotrero(datos())).toEqual(datos());
    const vacio = datos({ tipoDePasto: null, fuenteDeAgua: null, capacidadUa: null, diasDeDescanso: null });
    expect(validarPotrero(vacio)).toEqual(vacio);
  });

  it.each([
    { capacidadUa: '0' },
    { capacidadUa: '-3' },
    { capacidadUa: '100000' },
    { diasDeDescanso: 0 },
    { diasDeDescanso: 366 },
    { diasDeDescanso: 1.5 },
    { tipoDePasto: '' },
    { fuenteDeAgua: 'x'.repeat(81) },
    { observaciones: 'x'.repeat(501) },
  ])('rechaza %j', (cambios) => {
    expect(() => validarPotrero(datos(cambios))).toThrow(PotreroInvalido);
  });
});
