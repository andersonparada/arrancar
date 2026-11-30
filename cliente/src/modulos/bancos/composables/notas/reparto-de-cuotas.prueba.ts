import { describe, expect, it } from 'vitest';
import { cuotasValidas, motivoSinReparto, repartirEnCuotas } from './reparto-de-cuotas';

describe('reparto de cuotas', () => {
  it('reparte en partes iguales cuando cuadra', () => {
    expect(repartirEnCuotas('1200.00', 3).map((c) => c.monto)).toEqual(['400.00', '400.00', '400.00']);
  });

  it('la última cuota absorbe el redondeo y la suma es el total', () => {
    const cuotas = repartirEnCuotas('100.00', 3);
    expect(cuotas.map((c) => c.monto)).toEqual(['33.33', '33.33', '33.34']);
    expect(cuotas.reduce((suma, c) => suma + Math.round(Number(c.monto) * 100), 0)).toBe(10000);
    expect(cuotas.map((c) => c.numero)).toEqual([1, 2, 3]);
  });

  it('no reparte con cuotas o monto que no sirven', () => {
    expect(repartirEnCuotas('100.00', 1)).toEqual([]);
    expect(repartirEnCuotas('100.00', 61)).toEqual([]);
    expect(repartirEnCuotas('100.00', 2.5)).toEqual([]);
    expect(repartirEnCuotas('', 3)).toEqual([]);
    expect(repartirEnCuotas('0.02', 3)).toEqual([]);
  });

  it('valida el número de cuotas de 2 a 60', () => {
    expect(cuotasValidas(2)).toBe(true);
    expect(cuotasValidas('60')).toBe(true);
    expect(cuotasValidas(1)).toBe(false);
    expect(cuotasValidas('')).toBe(false);
  });

  it('explica por qué no hay reparto', () => {
    expect(motivoSinReparto('100', 1)).toContain('entre 2 y 60');
    expect(motivoSinReparto('', 3)).toContain('monto total');
    expect(motivoSinReparto('0.02', 3)).toContain('muy pequeño');
    expect(motivoSinReparto('100', 3)).toBeNull();
  });
});
