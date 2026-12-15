import { describe, expect, it } from 'vitest';
import { cruzaMonedas, monedaExtranjeraUnica, tipoRealDeducido } from './conversion-de-transferencia';

describe('conversión en una transferencia', () => {
  it('detecta monedas distintas', () => {
    expect(cruzaMonedas('USD', 'GTQ')).toBe(true);
    expect(cruzaMonedas('USD', 'USD')).toBe(false);
  });

  it('deduce el tipo real con cinco decimales, en cualquier sentido', () => {
    expect(tipoRealDeducido({ moneda: 'USD', monto: '1000' }, { moneda: 'GTQ', monto: '7650.50' })).toBe('7.65050');
    expect(tipoRealDeducido({ moneda: 'GTQ', monto: '7650' }, { moneda: 'USD', monto: '1000' })).toBe('7.65000');
  });

  it('redondea desde la mitad y soporta tipos menores a uno', () => {
    expect(tipoRealDeducido({ moneda: 'JPY', monto: '10000' }, { moneda: 'GTQ', monto: '400.01' })).toBe('0.04000');
    expect(tipoRealDeducido({ moneda: 'USD', monto: '3' }, { moneda: 'GTQ', monto: '10' })).toBe('3.33333');
  });

  it('no deduce nada entre dos extranjeras, sin conversión o con montos inválidos', () => {
    expect(tipoRealDeducido({ moneda: 'USD', monto: '10' }, { moneda: 'EUR', monto: '9' })).toBeNull();
    expect(tipoRealDeducido({ moneda: 'GTQ', monto: '10' }, { moneda: 'GTQ', monto: '10' })).toBeNull();
    expect(tipoRealDeducido({ moneda: 'USD', monto: '' }, { moneda: 'GTQ', monto: '10' })).toBeNull();
    expect(tipoRealDeducido({ moneda: 'USD', monto: '0' }, { moneda: 'GTQ', monto: '10' })).toBeNull();
  });

  it('dice cuál es la moneda extranjera cuando solo hay una', () => {
    expect(monedaExtranjeraUnica('USD', 'GTQ')).toBe('USD');
    expect(monedaExtranjeraUnica('GTQ', 'EUR')).toBe('EUR');
    expect(monedaExtranjeraUnica('USD', 'EUR')).toBeNull();
    expect(monedaExtranjeraUnica('USD', 'USD')).toBeNull();
    expect(monedaExtranjeraUnica('GTQ', 'GTQ')).toBeNull();
  });
});
