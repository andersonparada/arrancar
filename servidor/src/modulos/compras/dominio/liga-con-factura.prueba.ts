import { describe, expect, it } from 'vitest';
import { OrdenInvalida, OrdenNoEditable } from './errores.js';
import { exigirCantidadYReposicion, repartirLinea, signoDe, type ParteSolicitada } from './liga-con-factura.js';

const linea = (ligado = 0n) => ({
  total: 1_120_000n,
  costo: 1_000_000n,
  totalEnMoneda: null,
  ligado: { total: ligado, costo: 0n, totalEnMoneda: 0n },
});

const parte = (cantidad: string, total: string | null = null): ParteSolicitada => ({
  lineaDeDocumentoId: 'l',
  lineaDeOrdenId: crypto.randomUUID(),
  cantidad,
  total,
  repone: null,
});

describe('repartir una línea de la factura', () => {
  it('reparte por cantidad y la última se lleva el resto', () => {
    const montos = repartirLinea(linea(), [parte('1'), parte('2')]);

    expect(montos.map((m) => m.total)).toEqual([373_333n, 746_667n]);
    expect(montos[0]!.costo).toBe(333_333n);
  });

  it('nunca pasa de lo que queda, y el error no dice montos', () => {
    expect(() => repartirLinea(linea(1_000_000n), [parte('1', '1500.00')])).toThrow(OrdenNoEditable);
    expect(() => repartirLinea(linea(1_000_000n), [parte('1', '1500.00')])).not.toThrow(/\d/);
    expect(() => repartirLinea(linea(1_120_000n), [parte('1')])).toThrow(OrdenNoEditable);
  });
});

describe('qué admite cada documento', () => {
  it('una nota por precio va sin cantidad; por cantidad pregunta si lo reponen', () => {
    expect(exigirCantidadYReposicion('nota_de_credito', parte('0'))).toBeNull();
    expect(() => exigirCantidadYReposicion('nota_de_credito', parte('2'))).toThrow(OrdenInvalida);
    expect(() => exigirCantidadYReposicion('factura', parte('0'))).toThrow(OrdenInvalida);
    expect(signoDe('nota_de_credito')).toBe(-1);
    expect(signoDe('factura_pequeno_contribuyente')).toBe(1);
  });
});
