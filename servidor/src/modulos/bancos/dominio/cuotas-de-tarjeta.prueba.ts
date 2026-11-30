import { describe, expect, it } from 'vitest';
import { repartirEnCuotas } from './cuotas-de-tarjeta.js';
import { CuotasInvalidas } from './errores-de-cortes.js';

describe('repartirEnCuotas', () => {
  it('reparte en partes iguales cuando el total es divisible', () => {
    expect(repartirEnCuotas(120_000, 3)).toEqual([40_000, 40_000, 40_000]);
  });

  it('la última cuota absorbe el redondeo y la suma es siempre el total', () => {
    const cuotas = repartirEnCuotas(100_000, 3);

    expect(cuotas).toEqual([33_333, 33_333, 33_334]);
    expect(cuotas.reduce((suma, c) => suma + c, 0)).toBe(100_000);
  });

  it.each([1, 0, 61, 2.5, -3])('rechaza %s cuotas', (cantidad) => {
    expect(() => repartirEnCuotas(100_000, cantidad)).toThrow(CuotasInvalidas);
  });

  it('rechaza un monto que no alcanza para un centavo por cuota', () => {
    expect(() => repartirEnCuotas(5, 6)).toThrow(CuotasInvalidas);
  });
});
