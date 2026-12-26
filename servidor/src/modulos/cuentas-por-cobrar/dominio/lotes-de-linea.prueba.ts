import { describe, expect, it } from 'vitest';
import { renglonesDeLinea } from './descarga-de-venta.js';
import { VentaInvalida } from './errores-de-ventas.js';
import { RepartoDeLotesIncorrecto } from './errores-de-descarga.js';
import { lotesDeLasFilas, type LotesPedidos } from './lotes-de-linea.js';

const queso = { productoId: 'queso', descripcion: 'Queso', descarga: 'existencia' as const, cantidad: '8' };
const combo = { productoId: 'combo', descripcion: 'Canasta', descarga: 'ninguna' as const, cantidad: '2' };
const refresco = { productoId: 'refresco', descripcion: 'Refresco', descarga: 'existencia' as const, cantidad: '4' };
const toma = (loteId: string, cantidad: string, productoId?: string) => ({
  loteId,
  cantidad,
  ...(productoId ? { productoId } : {}),
});

describe('lotes de una línea pedida', () => {
  it('un solo lote lleva toda la cantidad y el reparto se toma como viene', () => {
    expect(lotesDeLasFilas({ loteId: 'a' }, [queso])[0]!.lotes).toEqual([{ loteId: 'a', cantidad: '8' }]);
    const repartido = lotesDeLasFilas({ lotes: [toma('a', '5'), toma('b', '3')] }, [queso]);
    expect(repartido[0]!.lotes).toEqual([toma('a', '5'), toma('b', '3')]);
  });

  it('en un combo cada lote va al componente que se nombra', () => {
    const pedido = { lotes: [toma('a', '4', 'refresco')], lotesPorRegistrar: ['queso'] };

    const filas = lotesDeLasFilas(pedido, [combo, refresco, queso]);

    expect(filas).toEqual([
      { lotes: [], lotePorRegistrar: false },
      { lotes: [{ loteId: 'a', cantidad: '4' }], lotePorRegistrar: false },
      { lotes: [], lotePorRegistrar: true },
    ]);
  });

  it.each<[string, LotesPedidos]>([
    ['un lote en lo que no sale de la bodega', { loteId: 'a' }],
    ['un producto que no está en la línea', { lotesPorRegistrar: ['otro'] }],
    [
      'el lote y «no está en la lista» a la vez',
      { lotes: [toma('a', '4', 'refresco')], lotesPorRegistrar: ['refresco'] },
    ],
  ])('rechaza %s', (_caso, pedido) => {
    expect(() => lotesDeLasFilas(pedido, [combo, refresco])).toThrow(VentaInvalida);
  });

  it.each([[[toma('a', '5'), toma('b', '2')]], [[toma('a', '4'), toma('a', '4')]]])(
    'exige la suma exacta sin repetir lotes (%#)',
    (lotes) => {
      expect(() => lotesDeLasFilas({ lotes }, [queso])).toThrow(RepartoDeLotesIncorrecto);
    },
  );
});

describe('renglones con que sale una línea', () => {
  const linea = { ...queso, orden: 1, articuloId: 'art', total: '80.00' };

  it('uno por lote, todos con su línea', () => {
    const renglones = renglonesDeLinea(
      { ...linea, lotes: [toma('a', '5'), toma('b', '3')], lotePorRegistrar: false },
      'linea-1',
    );

    expect(renglones).toMatchObject([
      { loteId: 'a', cantidad: '5', lineaId: 'linea-1', orden: 1 },
      { loteId: 'b', cantidad: '3', lineaId: 'linea-1', orden: 1 },
    ]);
  });

  it('sin lotes, un solo renglón con todo', () => {
    expect(renglonesDeLinea({ ...linea, lotes: [], lotePorRegistrar: true })).toMatchObject([
      { loteId: null, cantidad: '8', lotePorRegistrar: true },
    ]);
  });
});
