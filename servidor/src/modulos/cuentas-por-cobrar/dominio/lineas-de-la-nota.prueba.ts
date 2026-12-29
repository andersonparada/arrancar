import { describe, expect, it } from 'vitest';
import type { LineaVendida } from './devolucion-de-venta.js';
import { lineasDeLaNota } from './lineas-de-la-nota.js';

const linea = (lineaId: string, cambios: Partial<LineaVendida> = {}): LineaVendida => ({
  ...{ lineaId, lineaDeComboId: null, descripcion: lineaId, tipo: 'articulo', cantidad: 100_000 },
  ...{ totalCentavos: 112_000, claseFiscal: 'gravada', conceptoDeIngresoId: 'c', estadoDeDescarga: 'hecha' },
  ...{ devueltaCantidad: 0, devueltaCentavos: 0, salidas: [] },
  ...cambios,
});

const fila = (lineaId: string, cantidad: number, montoCentavos: number) => ({
  ...{ lineaId, cantidad, montoCentavos, movimientoDeSalidaId: null, cantidadBase: null },
});

describe('las líneas de la nota', () => {
  it('suma lo que vuelve de cada lote en una sola línea', () => {
    const lineas = lineasDeLaNota([linea('maiz')], [fila('maiz', 20_000, 33_600), fila('maiz', 10_000, 0)]);
    expect(lineas).toMatchObject([{ cantidad: 30_000, montoCentavos: 33_600 }]);
  });

  it('reparte el monto del combo entre sus componentes, sin perder centavos', () => {
    const vendidas = [
      linea('combo', { tipo: 'combo' }),
      linea('a', { lineaDeComboId: 'combo', totalCentavos: 100 }),
      linea('b', { lineaDeComboId: 'combo', totalCentavos: 200 }),
    ];
    const lineas = lineasDeLaNota(vendidas, [fila('combo', 10_000, 100), fila('a', 10_000, 0), fila('b', 20_000, 0)]);
    expect(lineas.map((l) => [l.vendida.lineaId, l.cantidad, l.montoCentavos])).toEqual([
      ['a', 10_000, 33],
      ['b', 20_000, 67],
    ]);
  });
});
