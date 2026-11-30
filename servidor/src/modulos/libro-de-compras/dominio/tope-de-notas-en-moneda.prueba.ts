import { describe, expect, it } from 'vitest';
import { NotaSuperaLaFactura } from './errores-de-documento.js';
import { NotaDeDebitoSostieneNotasDeCredito } from './errores-de-baja.js';
import {
  exigirQueLaNotaNoSupereLaFactura,
  exigirQueLasNotasDeCreditoSigaCabiendo,
  type FacturaConNotas,
} from './tope-de-notas.js';

/** Factura de 1,000.00 USD al 7.70 (Q7,700.00). */
const facturaEnDolares = (cambios: Partial<FacturaConNotas> = {}): FacturaConNotas => ({
  total: 770000,
  iva: 82500,
  totalDeNotasDeCredito: 0,
  ivaDeNotasDeCredito: 0,
  totalDeNotasDeDebito: 0,
  ivaDeNotasDeDebito: 0,
  enMoneda: { total: 100000, totalDeNotasDeCredito: 0, totalDeNotasDeDebito: 0 },
  ...cambios,
});

describe('exigirQueLaNotaNoSupereLaFactura en moneda extranjera', () => {
  it('la nota que anula la factura completa se acepta aunque su tipo de cambio sea mayor', () => {
    const nota = { tipo: 'nota_de_credito' as const, total: 780000, totalEnMoneda: 100000 };
    expect(() => exigirQueLaNotaNoSupereLaFactura(facturaEnDolares(), nota)).not.toThrow();
  });

  it('rechaza la nota que pasa la factura en dólares aunque en quetzales quepa (el tipo bajó)', () => {
    const nota = { tipo: 'nota_de_credito' as const, total: 760000, totalEnMoneda: 100100 };
    expect(() => exigirQueLaNotaNoSupereLaFactura(facturaEnDolares(), nota)).toThrow(NotaSuperaLaFactura);
  });

  it('suma las notas vigentes y las de débito en la moneda de la factura', () => {
    const factura = facturaEnDolares({
      enMoneda: { total: 100000, totalDeNotasDeCredito: 60000, totalDeNotasDeDebito: 10000 },
    });
    const caben = { tipo: 'nota_de_credito' as const, total: 1, totalEnMoneda: 50000 };
    const sobra = { tipo: 'nota_de_credito' as const, total: 1, totalEnMoneda: 50001 };
    expect(() => exigirQueLaNotaNoSupereLaFactura(factura, caben)).not.toThrow();
    expect(() => exigirQueLaNotaNoSupereLaFactura(factura, sobra)).toThrow(NotaSuperaLaFactura);
  });
});

describe('exigirQueLasNotasDeCreditoSigaCabiendo en moneda extranjera', () => {
  it('acepta anular la nota de débito si en dólares todo cabe aunque en quetzales parezca pasarse', () => {
    const factura = facturaEnDolares({
      total: 760000,
      totalDeNotasDeCredito: 780000,
      totalDeNotasDeDebito: 77000,
      enMoneda: { total: 100000, totalDeNotasDeCredito: 100000, totalDeNotasDeDebito: 10000 },
    });
    const nota = { total: 77000, iva: 8250, totalEnMoneda: 10000 };
    expect(() => exigirQueLasNotasDeCreditoSigaCabiendo(factura, nota)).not.toThrow();
  });

  it('rechaza anularla si en dólares las notas de crédito pasan la factura aunque en quetzales quepan', () => {
    const factura = facturaEnDolares({
      totalDeNotasDeCredito: 769769,
      totalDeNotasDeDebito: 770,
      enMoneda: { total: 100000, totalDeNotasDeCredito: 100100, totalDeNotasDeDebito: 100 },
    });
    const nota = { total: 770, iva: 83, totalEnMoneda: 100 };
    expect(() => exigirQueLasNotasDeCreditoSigaCabiendo(factura, nota)).toThrow(NotaDeDebitoSostieneNotasDeCredito);
  });

  it('no mide el IVA en quetzales', () => {
    const factura = facturaEnDolares({
      ivaDeNotasDeCredito: 999999,
      enMoneda: { total: 100000, totalDeNotasDeCredito: 50000, totalDeNotasDeDebito: 10000 },
    });
    const nota = { total: 77000, iva: 8250, totalEnMoneda: 10000 };
    expect(() => exigirQueLasNotasDeCreditoSigaCabiendo(factura, nota)).not.toThrow();
  });
});
