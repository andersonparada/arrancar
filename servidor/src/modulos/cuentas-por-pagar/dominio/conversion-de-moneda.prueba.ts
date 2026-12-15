import { describe, expect, it } from 'vitest';
import { aMoneda, aQuetzales } from './conversion-de-moneda.js';

describe('conversión de moneda en Cuentas por pagar', () => {
  it('en quetzales el equivalente es el mismo monto, sin importar el tipo', () => {
    expect(aQuetzales(12345, { moneda: 'GTQ', tipoDeCambio: '1' })).toBe(12345);
    expect(aMoneda(12345, { moneda: 'GTQ', tipoDeCambio: '1' })).toBe(12345);
  });

  it('en dólares multiplica por el tipo y redondea al centavo desde la mitad', () => {
    expect(aQuetzales(100000, { moneda: 'USD', tipoDeCambio: '7.5' })).toBe(750000);
    expect(aQuetzales(333, { moneda: 'USD', tipoDeCambio: '7.64489' })).toBe(2546);
    expect(aQuetzales(1, { moneda: 'USD', tipoDeCambio: '7.5' })).toBe(8);
  });

  it('de quetzales a dólares divide por el tipo', () => {
    expect(aMoneda(750000, { moneda: 'USD', tipoDeCambio: '7.5' })).toBe(100000);
    expect(aMoneda(10000, { moneda: 'USD', tipoDeCambio: '7.5' })).toBe(1333);
  });
});
