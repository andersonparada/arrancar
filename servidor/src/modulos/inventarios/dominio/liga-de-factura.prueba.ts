import { describe, expect, it } from 'vitest';
import type { SaldoDeEntrada } from './devolucion-por-facturar.js';
import { NadaPorLigar } from './errores-de-ligas.js';
import { diferenciaPideMotivo, fechaDeLaLiga, tramosDeLaLiga, type LineaPorLigar } from './liga-de-factura.js';

/** Un vale de `sacos` a `costo` centavos en total (casos de ME-LLEGO §11). */
const saldo = (movimientoId: string, sacos: bigint, costo: bigint): SaldoDeEntrada => ({
  movimientoId,
  articuloId: 'a1',
  loteId: null,
  cantidad: sacos * 10_000n,
  devuelta: 0n,
  ligada: 0n,
  deBaja: 0n,
  costoCentavos: costo,
  costoQuitado: 0n,
});

const linea = (sacos: bigint, costo: bigint, saldos: SaldoDeEntrada[]): LineaPorLigar => ({
  lineaId: 'l1',
  pendienteCentavos: costo,
  cantidadLibre: sacos * 10_000n,
  entradas: saldos.map((s) => ({ entradaId: `e-${s.movimientoId}`, saldo: s, pedida: null })),
});

const costos = (lineas: LineaPorLigar[]) =>
  tramosDeLaLiga(lineas).map((t) => [t.costoRecibido, t.costoFacturado, t.cantidad / 10_000n]);

describe('ligar una factura a sus entradas', () => {
  it('caso 11: dos vales y una factura reparten lo facturado por cantidad', () => {
    const vales = [saldo('m1', 10n, 250_000n), saldo('m2', 20n, 504_000n)];

    expect(costos([linea(30n, 753_000n, vales)])).toEqual([
      [250_000n, 251_000n, 10n],
      [504_000n, 502_000n, 20n],
    ]);
  });

  it('caso 12: facturan más de lo que llegó y el resto queda en la línea', () => {
    expect(costos([linea(40n, 1_020_000n, [saldo('m1', 38n, 950_000n)])])).toEqual([[950_000n, 969_000n, 38n]]);
  });

  it('llegó más de lo que facturan: lo demás sigue por facturar', () => {
    expect(costos([linea(30n, 765_000n, [saldo('m1', 40n, 1_000_000n)])])).toEqual([[750_000n, 765_000n, 30n]]);
  });

  it('caso 13: ligada de una en una cierra al centavo', () => {
    const vale = saldo('m1', 3n, 8_929n);
    const una = { entradaId: 'e', saldo: vale, pedida: 10_000n };

    const tramos = tramosDeLaLiga([{ ...linea(3n, 9_000n, []), entradas: [una, una, { ...una, pedida: null }] }]);

    expect(tramos.map((t) => t.costoRecibido)).toEqual([2_976n, 2_976n, 2_977n]);
    expect(tramos.map((t) => t.costoFacturado)).toEqual([3_000n, 3_000n, 3_000n]);
  });

  describe('las partes que liga otro módulo', () => {
    const parte = (movimientoId: string, costo: bigint, tope: bigint): LineaPorLigar => ({
      ...linea(10n, costo, [saldo(movimientoId, 10n, 4_464n)]),
      topeCentavos: tope,
    });

    it('lo pendiente de la línea es el tope de las dos juntas: 10 por Q44.65 y 10 por Q44.64', () => {
      const partes = [parte('m1', 4_465n, 8_929n), parte('m2', 4_465n, 8_929n)];

      expect(tramosDeLaLiga(partes).map((t) => t.costoFacturado)).toEqual([4_465n, 4_464n]);
    });

    it('el tope se descuenta con lo tomado, no con lo que pide la parte', () => {
      const partes = [
        { ...parte('m1', 10_000n, 10_000n), cantidadLibre: 200_000n },
        { ...parte('m2', 5_000n, 10_000n), cantidadLibre: 100_000n },
      ];

      expect(tramosDeLaLiga(partes).map((t) => t.costoFacturado)).toEqual([5_000n, 5_000n]);
    });
  });

  it('sin nada pendiente de un lado, no hay liga', () => {
    expect(() => tramosDeLaLiga([linea(10n, 0n, [saldo('m1', 10n, 100n)])])).toThrow(NadaPorLigar);
    expect(() => tramosDeLaLiga([linea(0n, 100n, [saldo('m1', 10n, 100n)])])).toThrow(NadaPorLigar);
  });
});

describe('cuándo la diferencia pide motivo', () => {
  it('pasa de lo menor entre 2 % y Q100, e ignora hasta Q1', () => {
    expect(diferenciaPideMotivo(1_000_000n, 1_010_000n)).toBe(false);
    expect(diferenciaPideMotivo(1_000_000n, 1_010_001n)).toBe(true);
    expect(diferenciaPideMotivo(1_000_000n, 980_000n)).toBe(true);
    expect(diferenciaPideMotivo(10_000n, 10_200n)).toBe(false);
    expect(diferenciaPideMotivo(10_000n, 10_201n)).toBe(true);
    expect(diferenciaPideMotivo(1_000n, 1_100n)).toBe(false);
  });

  it('la liga lleva la fecha más tardía entre la factura y las entradas', () => {
    expect(fechaDeLaLiga('2027-01-10', ['2027-01-28', '2027-01-05'])).toBe('2027-01-28');
    expect(fechaDeLaLiga('2027-01-30', ['2027-01-28'])).toBe('2027-01-30');
  });
});
