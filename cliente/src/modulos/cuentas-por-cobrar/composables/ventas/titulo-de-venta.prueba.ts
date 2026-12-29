import { describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import { tituloDeVenta } from './titulo-de-venta';

const venta = (datos: object) => ({ numero: 7, numeroImpreso: null, ...datos }) as unknown as Venta;

describe('tituloDeVenta', () => {
  it('nombra el comprobante con su número impreso, o con el interno si no tiene', () => {
    expect(tituloDeVenta(venta({ numeroImpreso: 'A-12' }), 'Nota de envío')).toBe('Nota de envío No. A-12');
    expect(tituloDeVenta(venta({}), 'Nota de envío')).toBe('Nota de envío No. 7');
  });

  it('la que está por certificarse no lleva el nombre de un comprobante', () => {
    expect(tituloDeVenta(venta({ facturaElectronica: {} }), 'Nota de envío')).toBe('Venta No. 7');
  });

  it('con factura, manda la factura', () => {
    const factura = { tipoDte: 'FACT', serie: 'AB', numero: '123' };
    expect(tituloDeVenta(venta({ factura, facturaElectronica: {} }), 'Nota de envío')).toMatch(/^Factura FACT .*123/);
  });
});
