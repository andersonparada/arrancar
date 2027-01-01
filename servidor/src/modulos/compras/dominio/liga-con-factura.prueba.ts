import { describe, expect, it } from 'vitest';
import { OrdenInvalida, OrdenNoEditable } from './errores.js';
import {
  deCentavos,
  exigirCantidadYReposicion,
  repartirLinea,
  signoDe,
  type ParteSolicitada,
} from './liga-con-factura.js';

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

// Factura con IVA, su costo sin IVA y entre cuántas partes iguales se liga.
const EN_PARTES_IGUALES = [
  { total: 100_000n, costo: 89_286n, cuantas: 4 },
  { total: 50_000n, costo: 44_643n, cuantas: 5 },
  { total: 20_000n, costo: 17_857n, cuantas: 4 },
];
const suma = (montos: readonly bigint[]) => montos.reduce((a, b) => a + b, 0n);

describe('el costo de varias partes cuadra al centavo con el de la línea', () => {
  const entera = (total: bigint, costo: bigint) => ({ ...linea(), total, costo });

  it.each(EN_PARTES_IGUALES)('$total en $cuantas partes, en una sola liga', ({ total, costo, cuantas }) => {
    const partes = Array.from({ length: cuantas }, () => parte('1'));

    const costos = repartirLinea(entera(total, costo), partes).map((m) => m.costo);

    expect(suma(costos)).toBe(costo);
  });

  it.each(EN_PARTES_IGUALES)('$total en $cuantas ligas, una tras otra', ({ total, costo, cuantas }) => {
    const ligado = { total: 0n, costo: 0n, totalEnMoneda: 0n };
    const deCadaUna = deCentavos(total / BigInt(cuantas));

    for (let i = 0; i < cuantas; i++) {
      const [montos] = repartirLinea({ ...entera(total, costo), ligado }, [parte('1', deCadaUna)]);
      ligado.total += montos!.total;
      ligado.costo += montos!.costo;
      expect(ligado.costo).toBeLessThanOrEqual(costo);
    }

    expect(ligado).toMatchObject({ total, costo });
  });

  it('con centavos sueltos de lo desligado, la parte no cuesta más que su total', () => {
    const ligado = { total: 5_000n, costo: 4_462n, totalEnMoneda: 0n };

    const [montos] = repartirLinea({ ...entera(10_000n, 8_929n), ligado }, [parte('1', '0.01')]);

    expect(montos!.costo).toBe(1n);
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
