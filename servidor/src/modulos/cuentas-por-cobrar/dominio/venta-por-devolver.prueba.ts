import { describe, expect, it } from 'vitest';
import { numeroDeDevolucionDeVenta } from './venta-por-devolver.js';

describe('número de una devolución de venta', () => {
  it('con numeración corrida (año 0) no lleva el año', () => {
    expect(numeroDeDevolucionDeVenta({ numero: 1, anioDeNumero: 0 })).toBe('DV-1');
    expect(numeroDeDevolucionDeVenta({ numero: 3, anioDeNumero: 2026 })).toBe('DV-3-2026');
  });
});
