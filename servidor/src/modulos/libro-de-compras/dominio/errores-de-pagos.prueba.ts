import { describe, expect, it } from 'vitest';
import { NotasDePagoSinLigar } from './errores-de-pagos.js';

describe('las notas de pago sin ligar al apagar «Compras ya pagadas»', () => {
  it('dice dónde se hace cada cosa, con una', () => {
    expect(new NotasDePagoSinLigar(1).message).toBe(
      'Hay 1 nota de débito «Pago a proveedores» que no paga ninguna compra. Antes de apagar la opción, líguela a su ' +
        'compra en el Libro de compras. Si no tiene compra que ligarle, cámbiele en Bancos el concepto a «Anticipo a ' +
        'proveedores».',
    );
  });

  it('y con varias', () => {
    expect(new NotasDePagoSinLigar(3).message).toBe(
      'Hay 3 notas de débito «Pago a proveedores» que no pagan ninguna compra. Antes de apagar la opción, líguelas a ' +
        'su compra en el Libro de compras. Si no tienen compra que ligarles, cámbieles en Bancos el concepto a ' +
        '«Anticipo a proveedores».',
    );
  });
});
