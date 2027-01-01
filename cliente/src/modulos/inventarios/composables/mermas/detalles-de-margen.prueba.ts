import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MargenDeMerma } from '../../servicios/mermas.api';
import { detallesDeMargen } from './detalles-de-margen';

const articulo = {
  articuloId: 'a',
  articuloCodigo: 'M',
  articuloNombre: 'Molida',
  porcentaje: '2.000',
  conversion: null,
};

const margen = (bodegaId: string | null, bodegaNombre: string | null) =>
  ({
    valeDesde: '2026-01-01',
    valeHasta: '2026-12-31',
    articulos: [{ ...articulo, bodegaId, bodegaNombre }],
  }) as MargenDeMerma;

const articulosDe = (bodegaId: string | null, bodegaNombre: string | null) =>
  detallesDeMargen(margen(bodegaId, bodegaNombre)).find((d) => d.etiqueta === 'Artículos')?.valor;

describe('los artículos de un porcentaje de merma', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice la bodega, todas, o una que la persona no ve', () => {
    expect(articulosDe('b', 'Cuarto frío')).toBe('Molida: 2 % de lo vendido (Cuarto frío)');
    expect(articulosDe(null, null)).toContain('(todas las bodegas)');
    expect(articulosDe('b', null)).toContain('(una bodega que usted no ve)');
  });
});
