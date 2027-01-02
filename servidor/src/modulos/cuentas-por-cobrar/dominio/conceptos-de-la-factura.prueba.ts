import { describe, expect, it } from 'vitest';
import {
  conceptoPropuesto,
  conElConceptoElegido,
  productosSinConcepto,
  type LineaPorFacturar,
} from './conceptos-de-la-factura.js';

const linea = (productoId: string, cambios: Partial<LineaPorFacturar> = {}): LineaPorFacturar => ({
  ...{ productoId, descripcion: productoId, tipo: 'articulo', claseFiscal: 'gravada', totalCentavos: 100 },
  ...{ conceptoDeIngresoId: null, esComponenteDeCombo: false },
  ...cambios,
});

const permitidos = [
  { id: 'granos', nombre: 'Granos', tipo: 'bien' as const },
  { id: 'fletes', nombre: 'Fletes', tipo: 'servicio' as const },
];

describe('los conceptos que la venta no dice', () => {
  it('pide uno por producto sin concepto; no el combo, ni lo que suma cero', () => {
    const lineas = [
      linea('combo', { tipo: 'combo' }),
      linea('maiz'),
      linea('maiz'),
      linea('flete', { tipo: 'servicio' }),
      linea('regalo', { totalCentavos: 0 }),
      linea('frijol', { conceptoDeIngresoId: 'granos' }),
    ];

    expect(productosSinConcepto(lineas)).toEqual([
      { productoId: 'maiz', nombre: 'maiz', tipo: 'bien' },
      { productoId: 'flete', nombre: 'flete', tipo: 'servicio' },
    ]);
  });

  it('pone lo elegido y no cambia el que la línea ya decía', () => {
    const lineas = [linea('maiz'), linea('frijol', { conceptoDeIngresoId: 'otro' })];
    const elegidos = [
      { productoId: 'maiz', conceptoDeIngresoId: 'granos' },
      { productoId: 'frijol', conceptoDeIngresoId: 'granos' },
    ];

    expect(conElConceptoElegido(lineas, elegidos, permitidos)).toMatchObject([
      { conceptoDeIngresoId: 'granos' },
      { conceptoDeIngresoId: 'otro' },
    ]);
  });

  it('un error por cada producto que falta o cuyo concepto no sirve', () => {
    const elegidos = [{ productoId: 'maiz', conceptoDeIngresoId: 'fletes' }];
    const intento = () => conElConceptoElegido([linea('maiz'), linea('sorgo')], elegidos, permitidos);

    expect(intento).toThrowError(
      expect.objectContaining({
        detalles: [
          { campo: 'concepto.maiz', mensaje: 'Ese concepto ya no se puede usar. Elija otro para «maiz».' },
          { campo: 'concepto.sorgo', mensaje: 'Diga el concepto de ingreso de «sorgo».' },
        ],
      }),
    );
  });

  it.each([
    [['granos'], undefined, 'granos'],
    [[], 'granos', 'granos'],
    [[], 'fletes', null],
    [['fletes'], undefined, null],
    [[], undefined, null],
  ])('propone el de la factura anterior (%j) y si no, el de hoy (%s)', (anteriores, delProducto, propuesto) => {
    expect(conceptoPropuesto('bien', { permitidos, anteriores, delProducto })).toBe(propuesto);
  });
});
