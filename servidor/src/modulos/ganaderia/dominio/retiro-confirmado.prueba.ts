import { describe, expect, it } from 'vitest';
import { RetiroSinConfirmar } from './errores-de-sanidad.js';
import { exigirRetiroConfirmado } from './retiro.js';

describe('los días de retiro de la etiqueta', () => {
  it('en bovinos y búfalos sirven los del producto', () => {
    expect(() => exigirRetiroConfirmado('bovino', { leche: null, carne: null })).not.toThrow();
    expect(() => exigirRetiroConfirmado('bubalino', { leche: null, carne: null })).not.toThrow();
  });

  it('en ovejas y cabras hay que escribir los de carne y los de leche', () => {
    expect(() => exigirRetiroConfirmado('ovino', { leche: null, carne: 10 })).toThrow(RetiroSinConfirmar);
    expect(() => exigirRetiroConfirmado('caprino', { leche: 0, carne: null })).toThrow(RetiroSinConfirmar);
    expect(() => exigirRetiroConfirmado('caprino', { leche: 0, carne: 0 })).not.toThrow();
  });

  it('en caballos, que no se ordeñan, bastan los de carne', () => {
    expect(() => exigirRetiroConfirmado('equino', { leche: null, carne: null })).toThrow('de carne que dice');
    expect(() => exigirRetiroConfirmado('equino', { leche: null, carne: 0 })).not.toThrow();
  });
});
