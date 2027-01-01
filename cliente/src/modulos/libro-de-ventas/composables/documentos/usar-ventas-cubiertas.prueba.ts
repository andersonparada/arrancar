import { describe, expect, it } from 'vitest';
import { faltanVentas } from './usar-ventas-cubiertas';

const venta = (total: string) => ({ ventaId: total, numero: '1', fecha: '2027-01-01', total });

describe('ventas que cubre una factura', () => {
  it('avisa si lo que se ve no suma la factura', () => {
    expect(faltanVentas([venta('50.00'), venta('62.00')], '112.00')).toBe(false);
    expect(faltanVentas([venta('50.00')], '112.00')).toBe(true);
    expect(faltanVentas([], '112.00')).toBe(true);
  });
});
