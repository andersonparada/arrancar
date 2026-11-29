import { describe, expect, it } from 'vitest';
import { juntarAvisosDeMarcas } from './avisos-de-marcas';

describe('avisos de las marcas de la conciliación', () => {
  it('sin avisos nuevos deja los que ya se vieron', () => {
    expect(juntarAvisosDeMarcas(['A'], [])).toEqual(['A']);
    expect(juntarAvisosDeMarcas([], [])).toEqual([]);
  });

  it('suma los nuevos al final y no repite los que ya estaban', () => {
    expect(juntarAvisosDeMarcas(['A'], ['A', 'B', 'B'])).toEqual(['A', 'B']);
  });
});
