import { describe, expect, it } from 'vitest';
import { elegirElUnico } from './usar-conceptos-de-captura';

describe('elegirElUnico', () => {
  it('con un solo concepto posible lo deja elegido', () => {
    expect(elegirElUnico([{ valor: 'a' }], null)).toBe('a');
  });

  it('con varios no elige por la persona', () => {
    expect(elegirElUnico([{ valor: 'a' }, { valor: 'b' }], null)).toBeNull();
  });

  it('respeta lo elegido mientras siga siendo una opción', () => {
    expect(elegirElUnico([{ valor: 'a' }, { valor: 'b' }], 'b')).toBe('b');
    expect(elegirElUnico([{ valor: 'a' }, { valor: 'c' }], 'b')).toBeNull();
  });

  it('sin opciones no hay nada elegido', () => {
    expect(elegirElUnico([], 'a')).toBeNull();
  });
});
