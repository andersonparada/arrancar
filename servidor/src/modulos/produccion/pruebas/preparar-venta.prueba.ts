import { describe, expect, it } from 'vitest';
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
  ...{ articuloId, cantidad },
});

/** Reparte en orden de lo que hay de cada artículo, como Inventarios. */
const inventarioCon = (hay: Record<string, number>) => ({
  medir: async () => [],
  tomarCandados: async () => undefined,
  proponerLotes: async (
    _operador: Operador,
    { renglones }: { renglones: { articuloId: string; cantidad: string }[] },
  ) => {
    const queda = { ...hay };
    return renglones.map(({ articuloId, cantidad }) => {
      const toma = Math.min(queda[articuloId] ?? 0, Number(cantidad));
      queda[articuloId] = (queda[articuloId] ?? 0) - toma;
      const lotes = toma ? [{ loteId: null, cantidad: String(toma) }] : [];
      return { articuloId, lotes, faltante: (Number(cantidad) - toma).toFixed(4) };
    });
  },
});

const datos = { ventaId: 'v', bodegaId: 'b', fecha: '2026-12-29', lineas: [], yaTomado: [] };

describe('lo que lleva lo que se hace al momento', () => {
  it('multiplica por las veces y por lo vendido, y agrega la merma', () => {
    expect(ingredientesPara(version, '2', '1').map(({ cantidad }) => cantidad)).toEqual(['2.0000', '13.3333']);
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
});
