import { describe, expect, it } from 'vitest';
import { cabezasDeCategoria } from './textos-de-animales';

describe('cabezas de una categoría', () => {
  it('pone la categoría primero, sin plurales por especie', () => {
    expect(cabezasDeCategoria('cerda', 3)).toBe('Cerda: 3');
    expect(cabezasDeCategoria('cerda', 3, '+')).toBe('Cerda: +3');
  });
});
