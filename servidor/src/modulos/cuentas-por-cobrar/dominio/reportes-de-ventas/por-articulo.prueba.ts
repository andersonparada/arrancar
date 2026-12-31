import { describe, expect, it } from 'vitest';
import type { LineaLeida } from './filas-leidas.js';
import { ventasPorArticulo } from './por-articulo.js';

const linea = (cambios: Partial<LineaLeida>) =>
  ({
    ...{ articuloId: 'a', regimenIva: 'general', cantidad: '1.0000' },
    ...{ ingresoSinIvaCentavos: 3125, costoCentavos: 2183 },
    ...cambios,
  }) as LineaLeida;

const pedido = { articuloIds: ['a'], tasaDePequeno: 5 };

describe('lo vendido por artículo', () => {
  it('resta lo devuelto y deja aparte lo que no tiene costo y lo de combos', () => {
    const sueltas = [
      linea({}),
      linea({ cantidad: '-1.0000', ingresoSinIvaCentavos: -3125, costoCentavos: -2183 }),
      linea({}),
      linea({ costoCentavos: null }),
      linea({ articuloId: 'otro' }),
    ];
    const enCombos = [linea({ cantidad: '2.0000', ingresoSinIvaCentavos: 0, costoCentavos: 500 })];

    expect(ventasPorArticulo({ sueltas, enCombos }, pedido)).toEqual([
      {
        ...{ articuloId: 'a', cantidad: '1.0000', ventaCentavos: 3125, costoCentavos: 2183 },
        ...{ impuestoDePequenoCentavos: 0, cantidadSinCosto: '1.0000', ventaSinCostoCentavos: 3125 },
        ...{ cantidadEnCombos: '2.0000', costoEnCombosCentavos: 500 },
        cantidadConsumida: '0.0000',
      },
    ]);
  });

  it('lo devuelto que el cliente consumió se cuenta aparte: sí se hizo', () => {
    const sueltas = [linea({}), linea({ cantidad: '-1.0000', costoCentavos: 0, consumida: '1.0000' })];

    expect(ventasPorArticulo({ sueltas, enCombos: [] }, pedido)).toMatchObject([
      { cantidad: '0.0000', cantidadConsumida: '1.0000' },
    ]);
  });

  it('el pequeño contribuyente lleva su 5 %', () => {
    const sueltas = [linea({ regimenIva: 'pequeno_contribuyente', ingresoSinIvaCentavos: 3500 })];

    expect(ventasPorArticulo({ sueltas, enCombos: [] }, pedido)).toMatchObject([{ impuestoDePequenoCentavos: 175 }]);
  });
});
