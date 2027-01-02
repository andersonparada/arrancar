import { describe, expect, it } from 'vitest';
import { contar } from './contar';

describe('contar', () => {
  it('usa el singular solo con uno', () => {
    expect([0, 1, 2].map((n) => contar(n, 'artículo', 'artículos'))).toEqual([
      '0 artículos',
      '1 artículo',
      '2 artículos',
    ]);
  });
});
