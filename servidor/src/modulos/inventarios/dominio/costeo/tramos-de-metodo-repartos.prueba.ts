import { describe, expect, it } from 'vitest';
import { recalcularPorTramos, type TramoDeMetodo } from './tramos-de-metodo.js';
import type { MovimientoDeCosto } from './tipos.js';

const lb = (n: number): bigint => BigInt(n) * 10_000n;

const entrada = (id: string, fecha: string, secuencia: number) =>
  ({ id, tipo: 'entrada', cantidad: lb(100), valor: 20_000n, fecha, secuencia }) satisfies MovimientoDeCosto;
const flete = (id: string, sobre: string, posicion: { fecha: string; secuencia: number }) =>
  ({
    id,
    tipo: 'valor',
    cantidad: 0n,
    valor: 0n,
    ...posicion,
    reparto: { entradaId: sobre, parte: 4_000n },
  }) satisfies MovimientoDeCosto;

const TRAMOS: TramoDeMetodo[] = [
  { desde: '2000-01-01', metodo: 'promedio_ponderado' },
  { desde: '2027-01-01', metodo: 'peps' },
];

describe('varios movimientos en el tramo nuevo con repartos sobre entradas anteriores al cambio', () => {
  it('cada reparto absorbe lo mismo que en promedio puro, sin aplicar el factor una vez por movimiento', () => {
    const movimientos: MovimientoDeCosto[] = [
      entrada('e1', '2026-06-01', 1),
      entrada('e2', '2026-06-15', 2),
      { id: 's', tipo: 'salida', cantidad: lb(150), valor: 0n, fecha: '2026-07-01', secuencia: 3 },
      entrada('c', '2027-01-05', 4),
      flete('f', 'e1', { fecha: '2027-01-15', secuencia: 5 }),
      flete('g', 'e2', { fecha: '2027-01-16', secuencia: 6 }),
    ];
    const { resultados } = recalcularPorTramos(movimientos, TRAMOS);
    const porId = new Map(resultados.map((r) => [r.id, r]));
    const promedio = recalcularPorTramos(
      movimientos
        .slice(0, 3)
        .concat(
          flete('f', 'e1', { fecha: '2027-01-15', secuencia: 5 }),
          flete('g', 'e2', { fecha: '2027-01-16', secuencia: 6 }),
        ),
      [TRAMOS[0]!],
    );
    const puro = new Map(promedio.resultados.map((r) => [r.id, r]));
    // Cada entrada conserva 50 de 100 lb (f = 0,5) → 0,25 sobre el total de las dos: Q10.00 cada flete.
    expect(porId.get('f')!.costo).toBe(puro.get('f')!.costo);
    expect(porId.get('g')!.costo).toBe(puro.get('g')!.costo);
  });
});
