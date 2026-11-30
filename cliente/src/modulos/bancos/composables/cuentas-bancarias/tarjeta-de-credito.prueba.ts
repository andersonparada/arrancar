import { describe, expect, it } from 'vitest';
import {
  disponibleDeCredito,
  esTarjeta,
  hayTarjetasActivas,
  rotuloDeSaldo,
  saldoComoPasivo,
  saldoPorPagar,
  tarjetasPrincipalesPosibles,
} from './tarjeta-de-credito';

const tarjeta = (id: string, nombre: string, extra: object = {}) =>
  ({ id, nombre, tipo: 'tarjeta_de_credito', bancoId: 'b1', tarjetaPrincipalId: null, ...extra }) as never;

describe('tarjetas que pueden ser la principal', () => {
  it('solo ofrece tarjetas del mismo emisor, no ella misma ni las secundarias, por nombre', () => {
    const cuentas = [
      tarjeta('3', 'Visa USD'),
      tarjeta('1', 'Visa GTQ'),
      tarjeta('2', 'Otra', { bancoId: 'b2' }),
      tarjeta('4', 'Secundaria', { tarjetaPrincipalId: '3' }),
      { id: '5', nombre: 'Monetaria', tipo: 'monetaria', bancoId: 'b1', tarjetaPrincipalId: null } as never,
    ];
    const resultado = tarjetasPrincipalesPosibles(cuentas, { id: '1', bancoId: 'b1' });
    expect(resultado.map((cuenta: { nombre: string }) => cuenta.nombre)).toEqual(['Visa USD']);
  });
});

describe('tarjeta de crédito', () => {
  it('solo el tipo tarjeta_de_credito es tarjeta', () => {
    expect(esTarjeta({ tipo: 'tarjeta_de_credito' })).toBe(true);
    expect(esTarjeta({ tipo: 'monetaria' })).toBe(false);
    expect(esTarjeta(null)).toBe(false);
  });

  it('el saldo negativo se rotula «Saldo por pagar» y se muestra positivo', () => {
    expect(rotuloDeSaldo('tarjeta_de_credito', '-1500.00')).toBe('Saldo por pagar');
    expect(saldoPorPagar('-1500.00')).toBe('1500.00');
  });

  it('el saldo positivo de una tarjeta es «Saldo a favor» y en una monetaria sigue siendo «Saldo»', () => {
    expect(rotuloDeSaldo('tarjeta_de_credito', '20.00')).toBe('Saldo a favor');
    expect(rotuloDeSaldo('monetaria', '-20.00')).toBe('Saldo');
  });

  it('el disponible de crédito es el límite menos lo que se debe', () => {
    expect(disponibleDeCredito({ limiteDeCredito: '25000.00', saldo: '-1500.10' })).toBe('23499.90');
    expect(disponibleDeCredito({ limiteDeCredito: '25000.00', saldo: '100.00' })).toBe('25100.00');
    expect(disponibleDeCredito({ limiteDeCredito: null, saldo: '-5.00' })).toBeNull();
  });
});

describe('saldo como pasivo', () => {
  it('cambia el signo: lo debido sale positivo y el saldo a favor, negativo', () => {
    expect(saldoComoPasivo('-1500.00')).toBe('1500.00');
    expect(saldoComoPasivo('20.00')).toBe('-20.00');
    expect(saldoComoPasivo('0.00')).toBe('0.00');
  });
});

describe('tarjetas activas', () => {
  it('solo cuenta las tarjetas activas', () => {
    expect(hayTarjetasActivas([tarjeta('1', 'Visa', { activo: false })])).toBe(false);
    expect(hayTarjetasActivas([tarjeta('1', 'Visa', { activo: true })])).toBe(true);
    expect(hayTarjetasActivas([])).toBe(false);
  });
});
