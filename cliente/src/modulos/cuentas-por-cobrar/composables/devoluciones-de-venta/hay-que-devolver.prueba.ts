import { describe, expect, it } from 'vitest';
import type { LineaDeVenta } from '../../servicios/ventas.api';
import { hayQueDevolver } from './hay-que-devolver';

const venta = (...tipos: string[]) => ({ total: '100.00', lineas: tipos.map((tipo) => ({ tipo }) as LineaDeVenta) });

describe('cuándo se ofrece devolver', () => {
  it('una venta solo de servicios no ofrece devolver', () => {
    expect(hayQueDevolver(venta('servicio', 'servicio'))).toBe(false);
  });

  it('con algún bien, sí, aunque no lleve existencia', () => {
    expect(hayQueDevolver(venta('servicio', 'bien_sin_existencia'))).toBe(true);
    expect(hayQueDevolver(venta('articulo'))).toBe(true);
  });

  it('devuelta entera, no', () => {
    expect(hayQueDevolver({ ...venta('articulo'), neto: '0.00' })).toBe(false);
  });
});
