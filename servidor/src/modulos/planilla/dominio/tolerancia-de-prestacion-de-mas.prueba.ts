import { describe, expect, it } from 'vitest';
import { seTolera, topeDeTolerancia } from './tolerancia-de-prestacion-de-mas.js';

const con = (corresponde: number | null, exceso: number, porcentaje = 1) =>
  seTolera({ corresponde, pagado: (corresponde ?? 0) + exceso }, porcentaje);

describe('tolerancia de lo pagado de más de aguinaldo o Bono 14', () => {
  it('los dos casos de la finca: Q319.49 de Q317.99 y Q316.42 de Q315.38 pasan', () => {
    expect(seTolera({ corresponde: 31_799, pagado: 31_949 }, 1)).toBe(true);
    expect(seTolera({ corresponde: 31_538, pagado: 31_642 }, 1)).toBe(true);
  });

  it('el 1 % truncado al centavo: justo en el tope pasa y un centavo más no', () => {
    expect(topeDeTolerancia(31_799, 1)).toBe(317);
    expect(con(31_799, 316)).toBe(true);
    expect(con(31_799, 317)).toBe(true);
    expect(con(31_799, 318)).toBe(false);
  });

  it('con poco que corresponde el tope es Q1.00', () => {
    expect(con(5_000, 100)).toBe(true);
    expect(con(5_000, 101)).toBe(false);
  });

  it('con mucho que corresponde el tope es Q15.00, también con 2 %', () => {
    expect(con(500_000, 1_500)).toBe(true);
    expect(con(500_000, 1_501, 2)).toBe(false);
  });

  it('con 0 % un centavo de más pide motivo, sin el mínimo', () => {
    expect(con(31_799, 1, 0)).toBe(false);
  });

  it('nunca un exceso igual o mayor que lo que corresponde', () => {
    expect(con(100, 100)).toBe(false);
    expect(con(100, 99)).toBe(true);
    expect(con(31_799, 31_799)).toBe(false);
  });

  it('nada si corresponde Q0.00 o no hay con qué calcular', () => {
    expect(con(0, 1)).toBe(false);
    expect(con(null, 1)).toBe(false);
  });

  it('lo que no pasa de lo que corresponde no es un exceso que tolerar', () => {
    expect(con(31_799, 0)).toBe(false);
  });
});
