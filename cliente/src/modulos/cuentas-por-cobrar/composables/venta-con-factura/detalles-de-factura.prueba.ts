import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import { detallesDeLaFactura, estadoDeLaFactura, nombreDeLaVenta, SIN_VERIFICAR } from './detalles-de-factura';

const factura = {
  tipoDte: 'FACT',
  serie: 'A',
  numero: '123',
  autorizacion: 'x',
  fechaDeEmision: '2026-12-25',
  verificacion: 'sin_verificar',
  estadoSat: 'vigente' as const,
};
const venta = (cambio: Partial<Venta> = {}) =>
  ({ factura, estado: 'vigente', condicion: 'contado', total: '10.00', numero: 4, ...cambio }) as Venta;

describe('la ficha de una venta con factura', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice que está sin verificar con la SAT', () => {
    expect(estadoDeLaFactura(venta())).toBe(SIN_VERIFICAR);
    expect(detallesDeLaFactura(venta())).toContainEqual({ etiqueta: 'Serie y número', valor: 'A-123' });
  });

  it('anulada, dice si la factura quedó ocupada o libre', () => {
    const enLaSat = venta({ estado: 'anulada', factura: { ...factura, estadoSat: 'anulado' } });

    expect(estadoDeLaFactura(enLaSat)).toContain('no se puede volver a registrar');
    expect(estadoDeLaFactura(venta({ estado: 'anulada' }))).toContain('registrarla de nuevo');
  });

  it('se nombra por su factura; la de control, por su comprobante', () => {
    expect(nombreDeLaVenta(venta())).toBe('la factura A-123');
    expect(nombreDeLaVenta(venta({ factura: null, numeroImpreso: null }))).toBe('el comprobante No. 4');
  });
});
