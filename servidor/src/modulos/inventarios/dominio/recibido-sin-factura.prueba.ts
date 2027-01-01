import { describe, expect, it } from 'vitest';
import { saldoSinFactura } from './recibido-sin-factura.js';

const entrada = { costo: 100_000, devuelto: 0, ligado: 0, deBaja: 0, deBajaSinComprar: 0, iva: 12_000 };

describe('lo que queda de una entrada sin factura', () => {
  it('sin facturar ni devolver, cuenta y se debe entera, con su IVA', () => {
    expect(saldoSinFactura(entrada)).toEqual({
      compraCentavos: 100_000,
      porPagarCentavos: 100_000,
      ivaCentavos: 12_000,
    });
  });

  it('lo devuelto y lo ligado ya no cuentan, y el IVA va en proporción', () => {
    const saldo = saldoSinFactura({ ...entrada, devuelto: 25_000, ligado: 50_000 });
    expect(saldo).toEqual({ compraCentavos: 25_000, porPagarCentavos: 25_000, ivaCentavos: 3_000 });
  });

  it('lo perdonado se compró pero no se paga; lo regalado no fue compra', () => {
    expect(saldoSinFactura({ ...entrada, deBaja: 40_000 })).toMatchObject({
      compraCentavos: 100_000,
      porPagarCentavos: 60_000,
    });
    expect(saldoSinFactura({ ...entrada, deBaja: 40_000, deBajaSinComprar: 40_000 })).toMatchObject({
      compraCentavos: 60_000,
      porPagarCentavos: 60_000,
    });
  });
});
