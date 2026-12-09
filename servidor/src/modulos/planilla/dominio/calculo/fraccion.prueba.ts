import { describe, expect, it } from 'vitest';
import { centavosDeTexto, porcentajeDe } from './dinero.js';
import { aCentesimas, aEntero, aTexto, entre, fraccion, menor, por, restar, sumar } from './fraccion.js';

describe('fracciones exactas', () => {
  it('reduce y opera sin perder nada', () => {
    expect(sumar(fraccion(1, 3), fraccion(1, 6))).toEqual(fraccion(1, 2));
    expect(restar(fraccion(1), fraccion(1, 4))).toEqual(fraccion(3, 4));
    expect(por(fraccion(2, 3), fraccion(3, 4))).toEqual(fraccion(1, 2));
    expect(entre(fraccion(1), fraccion(6))).toEqual(fraccion(1, 6));
    expect(menor(fraccion(1, 3), fraccion(1, 2))).toEqual(fraccion(1, 3));
  });

  it('redondea la mitad hacia arriba y no pasa por flotantes', () => {
    expect(aEntero(fraccion(5, 2))).toBe(3);
    expect(aEntero(fraccion(10_000, 3))).toBe(3_333);
    expect(aCentesimas(fraccion(14, 3))).toBe(467);
    expect(aTexto(fraccion(14, 3))).toBe('4.67');
    expect(aTexto(fraccion(1, 2))).toBe('0.50');
  });

  it('no admite denominador cero', () => {
    expect(() => fraccion(1, 0)).toThrow();
  });

  it('convierte montos y porcentajes escritos con cuatro decimales', () => {
    expect(aEntero(centavosDeTexto('18.3333'))).toBe(1_833);
    expect(porcentajeDe(400_000, '4.8300')).toBe(19_320);
    expect(porcentajeDe(10_005, '10.6700')).toBe(1_068);
    expect(() => centavosDeTexto('1,5')).toThrow();
  });
});
