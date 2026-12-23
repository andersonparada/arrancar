import { describe, expect, it } from 'vitest';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { salidasDeLaVenta } from './salidas-de-la-venta.js';

const venta = (hechas: number, posteriores: string[]) =>
  ({
    id: 'venta',
    documentoDeInventarioId: hechas > posteriores.length ? 'al-vender' : null,
    descargas: { hechas, pendientes: 0 },
    salidasPosteriores: posteriores.map((lineaId) => ({ lineaId, documentoId: `doc-${lineaId}` })),
  }) as VentaParaAnular;

const origenes = (hechas: number, posteriores: string[]) =>
  salidasDeLaVenta(venta(hechas, posteriores)).map((salida) => salida.origenId);

describe('salidasDeLaVenta', () => {
  it('da la de la venta si todo salió con ella', () => {
    expect(origenes(2, [])).toEqual(['venta']);
  });

  it('suma la de cada línea que salió después', () => {
    expect(origenes(3, ['l2', 'l3'])).toEqual(['venta', 'l2', 'l3']);
  });

  it('no pide la de la venta si todo salió después', () => {
    expect(origenes(2, ['l1', 'l2'])).toEqual(['l1', 'l2']);
  });
});
