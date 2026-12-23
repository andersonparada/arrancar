import { describe, expect, it } from 'vitest';
import { exigirCompraHastaLaVenta } from './compra-y-venta.js';
import { CompraMayorQueVenta } from './errores.js';

describe('la compra y la venta del tipo manual', () => {
  it('rechaza una compra mayor que la venta, por poco que sea', () => {
    expect(() => exigirCompraHastaLaVenta('9', '5')).toThrow(CompraMayorQueVenta);
    expect(() => exigirCompraHastaLaVenta('7.00000002', '7.00000001')).toThrow(CompraMayorQueVenta);
  });

  it('acepta iguales, venta mayor y la falta de una de las dos', () => {
    expect(() => exigirCompraHastaLaVenta('7.5', '7.50')).not.toThrow();
    expect(() => exigirCompraHastaLaVenta('7.4', '7.6')).not.toThrow();
    expect(() => exigirCompraHastaLaVenta('9', null)).not.toThrow();
    expect(() => exigirCompraHastaLaVenta(null, '5')).not.toThrow();
  });
});
