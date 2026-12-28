import { describe, expect, it } from 'vitest';
import { enRenglones } from './en-renglones.js';

const porLetras = (texto: string) => texto.length;

describe('partir un texto en renglones', () => {
  it('llena cada renglón sin cortar palabras y sin perder ninguna', () => {
    expect(enRenglones('uno dos tres cuatro', 8, porLetras)).toEqual(['uno dos', 'tres', 'cuatro']);
  });

  it('una palabra más ancha que la columna sigue abajo', () => {
    expect(enRenglones('a abcdefghij b', 4, porLetras)).toEqual(['a', 'abcd', 'efgh', 'ij b']);
  });

  it('un texto vacío no deja renglones con letras', () => {
    expect(enRenglones('', 4, porLetras)).toEqual(['']);
  });
});
