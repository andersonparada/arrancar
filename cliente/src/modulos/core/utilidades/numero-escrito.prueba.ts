import { describe, expect, it } from 'vitest';
import { numeroEscrito, textoDelNumero } from './numero-escrito';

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
