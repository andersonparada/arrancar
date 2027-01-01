import { describe, expect, it } from 'vitest';
import { repartirLinea, type LineaDisponible } from './liga-con-factura.js';

/** US$1,520.00 a 7.70: Q11,704.00. */
const linea: LineaDisponible = {
  total: 1_170_400n,
  costo: 1_045_000n,
  totalEnMoneda: 152_000n,
  ligado: { total: 0n, costo: 0n, totalEnMoneda: 0n },
};
const parte = (total: string | null, cantidad = '20') => ({
  ...{ lineaDeDocumentoId: 'l', lineaDeOrdenId: 'o', repone: null },
  ...{ total, cantidad },
});

describe('repartir una línea en dólares', () => {
  it('lo que se escribe es en la moneda del documento y se convierte a quetzales', () => {
    expect(repartirLinea(linea, [parte('760')])).toEqual([
      { total: 585_200n, costo: 522_500n, totalEnMoneda: 76_000n },
    ]);
  });

  it('cierra la línea al centavo en las dos monedas', () => {
    const [una, otra] = repartirLinea(linea, [parte('506.67'), parte(null)]);

    expect(una!.total + otra!.total).toBe(linea.total);
    expect(una!.totalEnMoneda! + otra!.totalEnMoneda!).toBe(linea.totalEnMoneda);
  });

  it('no deja pasar de lo que queda en esa moneda', () => {
    expect(() => repartirLinea(linea, [parte('1520.01')])).toThrow('no cabe');
  });
});
