import { describe, expect, it } from 'vitest';
import type { VentaSinFactura } from '../../servicios/ventas-sin-factura.api';
import { mesAnterior, resumenDelAjuste } from './resumen-del-ajuste';

const venta = (total: string, ivaExigible: string, ajustada = false) =>
  ({ total, ivaExigible, ajustada }) as VentaSinFactura;

describe('ajuste de fin de mes', () => {
  it('propone el mes anterior, también en enero', () => {
    expect(mesAnterior(new Date(2026, 0, 5))).toBe('2025-12');
    expect(mesAnterior(new Date(2026, 11, 31))).toBe('2026-11');
  });

  it('suma solo lo que falta ajustar', () => {
    const resumen = resumenDelAjuste([venta('112.00', '12.00'), venta('56.00', '6.00'), venta('10.00', '1.00', true)]);
    expect(resumen).toEqual({ cuantas: 2, total: '168.00', iva: '18.00' });
  });
});
