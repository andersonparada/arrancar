import { describe, expect, it } from 'vitest';
import { repartirDiferencia, type ProductoConCosto } from './reparto-de-diferencia.js';

const producto = (articuloId: string, datos: Omit<ProductoConCosto, 'articuloId'>) => ({ articuloId, ...datos });

/** El caso H: 10.00 de lote y subproductos que valen 340.00 y 60.00; lo principal quedó en cero. */
const topados = [
  producto('carne', { clase: 'principal', valorDeReparto: 100_000, costo: 0 }),
  producto('hueso', { clase: 'subproducto', valorDeReparto: 34_000, costo: 850 }),
  producto('sebo', { clase: 'subproducto', valorDeReparto: 6_000, costo: 150 }),
];

describe('repartir un cambio de costo entre varios productos', () => {
  it('con un solo producto, todo es suyo', () => {
    const solo = [producto('a', { clase: 'principal', valorDeReparto: 0, costo: 500 })];
    expect(repartirDiferencia(1_234, solo)).toEqual([1_234]);
    expect(repartirDiferencia(-700, solo)).toEqual([-700]);
  });

  it('si sube, completa los subproductos hasta su valor y el resto va a lo principal', () => {
    expect(repartirDiferencia(50_000, topados)).toEqual([11_000, 33_150, 5_850]);
  });

  it('si sube poco, todo se queda en los subproductos', () => {
    expect(repartirDiferencia(3_900, topados)).toEqual([0, 3_315, 585]);
  });

  it('si baja, primero lo principal hasta cero y después los subproductos', () => {
    const conCosto = [
      producto('lomo', { clase: 'principal', valorDeReparto: 3_000, costo: 600 }),
      producto('molida', { clase: 'principal', valorDeReparto: 1_000, costo: 200 }),
      producto('hueso', { clase: 'subproducto', valorDeReparto: 500, costo: 500 }),
    ];
    expect(repartirDiferencia(-400, conCosto)).toEqual([-300, -100, 0]);
    expect(repartirDiferencia(-1_000, conCosto)).toEqual([-600, -200, -200]);
  });

  it('la suma nunca cambia, con centavos que no se dividen exactos', () => {
    for (const monto of [1, 7, 12_345, -1, -7, -999]) {
      expect(repartirDiferencia(monto, topados).reduce((a, b) => a + b, 0)).toBe(monto);
    }
  });
});
