import { describe, expect, it } from 'vitest';
import type { LineaVendida } from './devolucion-de-venta.js';
import { loHechoQueVuelve } from './insumos-de-devolucion.js';

/** Tres licuados con 1.5 de leche (15,000 diezmilésimas) repartida en una salida. */
const linea = (cambios: Partial<LineaVendida> = {}): LineaVendida => ({
  lineaId: 'l',
  lineaDeComboId: null,
  descripcion: 'Licuado',
  tipo: 'platillo',
  cantidad: 30_000,
  totalCentavos: 4500,
  claseFiscal: 'gravada',
  conceptoDeIngresoId: null,
  estadoDeDescarga: 'hecha',
  devueltaCantidad: 0,
  devueltaCentavos: 0,
  descarga: 'receta',
  salidas: [{ movimientoId: 'm', loteId: null, loteCodigo: null, articuloId: 'a', cantidad: 10_000, devuelta: 0 }],
  ...cambios,
});

const vuelve = (vendida: LineaVendida, destinoDeReceta: 'no_preparado' | 'perdido' | 'consumido') =>
  loHechoQueVuelve(vendida, { lineaId: 'l', cantidad: '1', destinoDeReceta }, 10_000);

describe('lo hecho al momento que vuelve', () => {
  it('pide decir qué pasó', () => {
    expect(() => loHechoQueVuelve(linea(), { lineaId: 'l', cantidad: '1' }, 10_000)).toThrow(/qué pasó/);
  });

  it('lo consumido no regresa insumos', () => {
    expect(vuelve(linea(), 'consumido').insumos).toEqual([]);
  });

  it('regresa en proporción y la última parte cierra sin residuos', () => {
    const cantidadDe = (vendida: LineaVendida) => vuelve(vendida, 'perdido').insumos[0]!.cantidadBase;
    const conDevuelto = (devueltaSinConsumir: number, devuelta: number) =>
      linea({ devueltaSinConsumir, salidas: [{ ...linea().salidas[0]!, devuelta }] });

    const partes = [cantidadDe(linea()), cantidadDe(conDevuelto(10_000, 3333))];
    partes.push(cantidadDe(conDevuelto(20_000, 6667)));

    expect(partes).toEqual([3333, 3334, 3333]);
  });
});
