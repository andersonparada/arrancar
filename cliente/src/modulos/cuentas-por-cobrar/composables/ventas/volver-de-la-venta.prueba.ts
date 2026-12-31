import { describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import { volverDeLaVenta } from './volver-de-la-venta';

const venta = { factura: {} } as unknown as Venta;

describe('volver de la ficha de una venta', () => {
  it('regresa a la lista de donde se llegó', () => {
    expect(volverDeLaVenta(venta, { de: 'por-certificar', puedeTranscribir: true }).ruta.name).toBe(
      'facturacion-fel.por-certificar',
    );
    expect(volverDeLaVenta(venta, { de: 'ventas', puedeTranscribir: true }).ruta.name).toBe(
      'cuentas-por-cobrar.ventas',
    );
  });

  it('la transcrita vuelve a «Venta con factura» y lo demás al Mostrador', () => {
    expect(volverDeLaVenta(venta, { de: undefined, puedeTranscribir: true }).ruta.name).toBe(
      'cuentas-por-cobrar.venta-con-factura',
    );
    expect(volverDeLaVenta(venta, { de: undefined, puedeTranscribir: false }).ruta.name).toBe(
      'cuentas-por-cobrar.mostrador',
    );
  });
});
