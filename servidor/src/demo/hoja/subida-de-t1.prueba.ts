import { describe, expect, it } from 'vitest';
import { subidaDeT1 } from './subida-de-t1.js';

describe('lo que sube T-1 al guardar el día', () => {
  it('son los ocho jornales con séptimo, bonificación y cargas', () => {
    // Salario 1,194.67 + bonificación 77.78 + prestaciones 364.97 + cuotas 127.47.
    expect(subidaDeT1(8)).toBe(176_489);
  });

  it('sin nadie en T-1 no sube nada', () => {
    expect(subidaDeT1(0)).toBe(0);
  });
});
