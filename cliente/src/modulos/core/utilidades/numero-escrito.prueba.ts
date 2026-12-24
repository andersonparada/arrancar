import { describe, expect, it } from 'vitest';
import {
  conCeroAntesDelPunto,
  numeroEscrito,
  textoDeLaCasilla,
  textoDelNumero,
  textoNormalizado,
} from './numero-escrito';

describe('lo escrito en un campo de número', () => {
  it('es un número; vacío sigue siendo vacío', () => {
    expect(numeroEscrito('1.50')).toBe(1.5);
    expect(numeroEscrito('0')).toBe(0);
    expect(numeroEscrito('')).toBe('');
  });

  it('conserva lo tecleado mientras valga lo mismo y muestra el valor si lo cambió el formulario', () => {
    expect(textoDelNumero(1.5, '1.50')).toBe('1.50');
    expect(textoDelNumero('', '')).toBe('');
    expect(textoDelNumero(2, '1.50')).toBe('2');
    expect(textoDelNumero(null, '1.50')).toBe('');
    expect(textoDelNumero('15', '')).toBe('15');
    // Un formulario que guarda `String(número)` no debe comerse el «.0» a medio teclear (1.05 se volvía 15).
    expect(textoDelNumero('1', '1.0')).toBe('1.0');
  });
});

describe('el texto de un campo de número', () => {
  it('lleva el cero antes del punto y no lleva ceros decimales de sobra', () => {
    expect(['.5', '-.5', '.0', '1.500', '2.0', '0.10', '100', '-12.05'].map(textoNormalizado)).toEqual([
      '0.5',
      '-0.5',
      '0',
      '1.5',
      '2',
      '0.1',
      '100',
      '-12.05',
    ]);
  });

  it('deja igual lo que no es un número decimal', () => {
    expect(['', '-', '.', '1e3', '1,5'].map(textoNormalizado)).toEqual(['', '-', '.', '1e3', '1,5']);
  });

  it('en la casilla queda lo tecleado hasta que el formulario cambie el valor', () => {
    const entrega = textoNormalizado;
    expect(textoDeLaCasilla('0.5', { escrito: '.5', entrega })).toBe('.5');
    expect(textoDeLaCasilla('7', { escrito: '.5', entrega })).toBe('7');
    expect(textoDeLaCasilla(null, { escrito: '.5', entrega })).toBe('');
  });

  it('a un campo de dinero escrito como texto solo se le pone el cero antes del punto', () => {
    expect(['.5', ',50', '-.5', ' .5', '1.50', '.', '', 'abc.5'].map(conCeroAntesDelPunto)).toEqual([
      '0.5',
      '0,50',
      '-0.5',
      ' 0.5',
      '1.50',
      '.',
      '',
      'abc.5',
    ]);
  });
});
