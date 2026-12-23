import { describe, expect, it } from 'vitest';
import { nombrarConResto } from './nombrar-con-resto.js';

describe('nombrar una lista en pocas palabras', () => {
  it('dice el primero y cuántos más', () => {
    expect(nombrarConResto(['Pante 3'])).toBe('Pante 3');
    expect(nombrarConResto(['Pante 3', 'Pante 4', 'Pante 5'])).toBe('Pante 3 y 2 más');
  });
});
