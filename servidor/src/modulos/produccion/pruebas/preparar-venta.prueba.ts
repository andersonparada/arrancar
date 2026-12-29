import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { proponerParaLaVenta } from '../aplicacion/casos-uso/ventas/proponer-para-la-venta.js';
import { ingredientesPara, type RenglonDePreparacion } from '../dominio/preparacion.js';
import type { Version } from '../dominio/receta.js';

const operador = {} as Operador;

const version = {
  renglones: [
    {
      id: 'r1',
      nombre: 'Banano',
      veces: 1,
      articulos: [{ articuloId: 'banano', cantidad: '1', unidadId: 'u', mermaPorcentaje: '0', principal: true }],
    },
    {
      id: 'r2',
      nombre: 'Fresa',
      veces: 2,
      articulos: [{ articuloId: 'fresa', cantidad: '3', unidadId: 'oz', mermaPorcentaje: '10', principal: true }],
    },
  ],
} as unknown as Version;

const renglon = (articuloId: string, cantidad: string): RenglonDePreparacion => ({
  ...{ renglonId: articuloId, nombre: articuloId, unidadId: 'u' },
  ...{ articuloId, cantidad, veces: null, quitado: false },
});

/** Reparte en orden de lo que hay de cada artículo; el grupo al que le falta algo no descuenta, como Inventarios. */
const inventarioCon = (hay: Record<string, number>) => ({
  medir: async () => [],
  tomarCandados: async () => undefined,
  proponerLotes: vi.fn(
    async (
      _operador: Operador,
      { renglones }: { renglones: { articuloId: string; cantidad: string; grupo?: string | null }[] },
    ) => {
      let queda = { ...hay };
      const porGrupo = new Map<unknown, typeof renglones>();
      for (const r of renglones) porGrupo.set(r.grupo, [...(porGrupo.get(r.grupo) ?? []), r]);
      return [...porGrupo.values()].flatMap((delGrupo) => {
        const despues = { ...queda };
        const repartos = delGrupo.map(({ articuloId, cantidad }) => {
          const toma = Math.min(despues[articuloId] ?? 0, Number(cantidad));
          despues[articuloId] = (despues[articuloId] ?? 0) - toma;
          const lotes = toma ? [{ loteId: null, cantidad: String(toma) }] : [];
          return { articuloId, lotes, faltante: (Number(cantidad) - toma).toFixed(4) };
        });
        if (repartos.every((r) => Number(r.faltante) === 0)) queda = despues;
        return repartos;
      });
    },
  ),
});

const datos = { ventaId: 'v', bodegaId: 'b', fecha: '2026-12-29', lineas: [], yaTomado: [] };

describe('lo que lleva lo que se hace al momento', () => {
  it('multiplica por las veces y por lo vendido, y agrega la merma', () => {
    const pedido = { producto: 'Split', vendida: '2', rendimiento: '1' };
    expect(ingredientesPara(version, pedido).map(({ cantidad }) => cantidad)).toEqual(['2.0000', '13.3333']);
  });

  it('la línea a la que le falta algo no toma nada y la siguiente usa lo que aquella no tomó', async () => {
    const lineas = [
      { lineaId: 'split', renglones: [renglon('banano', '1'), renglon('vainilla', '1')] },
      { lineaId: 'licuado', renglones: [renglon('banano', '1')] },
    ];

    const preparadas = await proponerParaLaVenta(inventarioCon({ banano: 1 }), operador, { datos, lineas });

    expect(preparadas).toEqual([
      { lineaId: 'split', ingredientes: [], faltantes: ['vainilla'] },
      { lineaId: 'licuado', ingredientes: [{ articuloId: 'banano', loteId: null, cantidad: '1' }], faltantes: [] },
    ]);
  });

  it('con varias líneas cortas pregunta una sola vez, con cada línea como grupo', async () => {
    const lineas = ['uno', 'dos', 'tres'].map((lineaId) => ({ lineaId, renglones: [renglon('vainilla', '1')] }));
    const inventario = inventarioCon({});

    const preparadas = await proponerParaLaVenta(inventario, operador, { datos, lineas });

    expect(preparadas.map((linea) => linea.faltantes)).toEqual([['vainilla'], ['vainilla'], ['vainilla']]);
    expect(inventario.proponerLotes).toHaveBeenCalledTimes(1);
    expect(inventario.proponerLotes.mock.calls[0]![1].renglones.map((r) => r.grupo)).toEqual(['uno', 'dos', 'tres']);
  });
});
