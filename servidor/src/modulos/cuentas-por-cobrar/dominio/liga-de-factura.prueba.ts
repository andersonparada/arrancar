import { describe, expect, it } from 'vitest';
import { exigirVentasLigables, type VentaQueSeLiga } from './liga-de-factura.js';

const venta = (cambios: Partial<VentaQueSeLiga> = {}): VentaQueSeLiga => ({
  numero: '1',
  fecha: '2027-01-02',
  cajaId: 'caja',
  clienteId: 'cliente',
  cargoId: null,
  motivo: null,
  ...cambios,
});
const factura = { clienteId: 'cliente', fecha: '2027-01-05' };
const ligar =
  (...ventas: VentaQueSeLiga[]) =>
  () =>
    exigirVentasLigables(ventas, factura);

describe('qué ventas puede cubrir juntas una factura', () => {
  it('varias del mismo cliente y caja, todas de contado o todas fiadas', () => {
    expect(ligar(venta(), venta({ numero: '2' }))).not.toThrow();
    expect(ligar(venta({ cargoId: 'a' }), venta({ cargoId: 'b' }))).not.toThrow();
  });

  it('una sola venta sin cliente', () => {
    expect(ligar(venta({ clienteId: null }))).not.toThrow();
  });

  it.each([
    ['sin cliente, más de una', [venta({ clienteId: null }), venta({ clienteId: null })], 'una venta por factura'],
    ['de cajas distintas', [venta(), venta({ cajaId: 'otra' })], 'cajas distintas'],
    ['de contado y fiadas', [venta(), venta({ cargoId: 'a' })], 'de contado y fiadas'],
    ['de otro cliente', [venta({ clienteId: 'otro' })], 'otro cliente'],
    ['entregada después de la factura', [venta({ fecha: '2027-01-06' })], 'después de la fecha'],
    ['con una devolución', [venta({ motivo: 'con_devolucion' })], 'devolución'],
  ])('rechaza las %s', (_caso, ventas, mensaje) => {
    expect(ligar(...ventas)).toThrow(mensaje);
  });
});

describe('la venta de una caja que el usuario no ve', () => {
  it.each([
    ['con motivo', venta({ oculta: true, motivo: 'con_castigo' })],
    ['de otro cliente', venta({ oculta: true, clienteId: 'otro' })],
  ])('%s: el rechazo no dice por qué', (_caso, ajena) => {
    expect(ligar(ajena)).toThrow('La venta n.º 1 es de una caja que usted no ve. Pida ayuda a quien la maneja.');
  });
});
