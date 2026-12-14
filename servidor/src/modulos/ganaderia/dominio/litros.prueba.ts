import { describe, expect, it } from 'vitest';
import { LecheInvalida } from './errores-de-leche.js';
import { aCentilitros, deCentilitros } from './litros.js';

describe('los litros', () => {
  it('pasan a centilitros enteros sin errores de decimales', () => {
    expect(aCentilitros('0.1') + aCentilitros('0.2')).toBe(aCentilitros('0.3'));
    expect(aCentilitros('12.5')).toBe(1250);
    expect(aCentilitros('7')).toBe(700);
  });

  it('vuelven a texto con dos decimales', () => {
    expect(deCentilitros(1250)).toBe('12.50');
    expect(deCentilitros(5)).toBe('0.05');
  });

  it('rechazan texto, negativos y más de dos decimales', () => {
    for (const malo of ['abc', '-1', '1.234', '', '1e3']) expect(() => aCentilitros(malo)).toThrow(LecheInvalida);
  });
});
