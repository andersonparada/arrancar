import { describe, expect, it } from 'vitest';
import {
  conMonedaDeLaCuenta,
  conMonedaSiSeConoce,
  equivalenteEnQuetzales,
  monedaDeLaCuenta,
  monedaDeLaCuentaPorId,
  textoDeCuentaConMoneda,
} from './moneda-de-la-cuenta';

const opciones = [
  { valor: null, texto: 'Elija una opción' },
  { valor: 'a', texto: 'Dólares (USD)', moneda: 'USD' },
  { valor: 'b', texto: 'Quetzales', moneda: 'GTQ' },
  { valor: 'c', texto: 'Sin dato' },
];

describe('moneda de la cuenta', () => {
  it('busca la moneda de la cuenta elegida y usa quetzales si no hay', () => {
    expect(monedaDeLaCuenta(opciones, 'a')).toBe('USD');
    expect(monedaDeLaCuenta(opciones, 'b')).toBe('GTQ');
    expect(monedaDeLaCuenta(opciones, 'c')).toBe('GTQ');
    expect(monedaDeLaCuenta(opciones, null)).toBe('GTQ');
    expect(monedaDeLaCuenta(opciones, 'x')).toBe('GTQ');
  });

  it('agrega la moneda al nombre solo si no es quetzal', () => {
    expect(textoDeCuentaConMoneda('Ahorro', 'USD')).toBe('Ahorro (USD)');
    expect(textoDeCuentaConMoneda('Ahorro', 'GTQ')).toBe('Ahorro');
  });

  it('calcula el equivalente en quetzales redondeando desde la mitad', () => {
    expect(equivalenteEnQuetzales('100', '7.64489')).toBe('764.49');
    expect(equivalenteEnQuetzales('0.01', '7.5')).toBe('0.08');
    expect(equivalenteEnQuetzales(10, '7.5')).toBe('75.00');
  });

  it('no calcula con montos o tipos inválidos', () => {
    expect(equivalenteEnQuetzales('', '7.5')).toBeNull();
    expect(equivalenteEnQuetzales('abc', '7.5')).toBeNull();
    expect(equivalenteEnQuetzales('10', null)).toBeNull();
    expect(equivalenteEnQuetzales('10', '0')).toBeNull();
  });
});

describe('moneda por cuenta', () => {
  const cuentas = [
    { id: 'a', moneda: 'USD' },
    { id: 'b', moneda: 'GTQ' },
  ];

  it('busca la moneda por id y usa quetzales si no hay', () => {
    expect(monedaDeLaCuentaPorId(cuentas, 'a')).toBe('USD');
    expect(monedaDeLaCuentaPorId(cuentas, 'x')).toBe('GTQ');
    expect(monedaDeLaCuentaPorId(cuentas, null)).toBe('GTQ');
  });

  it('agrega la moneda de su cuenta a cada solicitud o cheque', () => {
    const lista = conMonedaDeLaCuenta([{ cuentaBancariaId: 'a' }, { cuentaBancariaId: 'z' }], cuentas);
    expect(lista.map((r) => r.moneda)).toEqual(['USD', 'GTQ']);
  });

  it('sin la cuenta en el catálogo deja la moneda sin definir, no en quetzales', () => {
    const lista = conMonedaSiSeConoce([{ cuentaBancariaId: 'a' }, { cuentaBancariaId: 'z' }], cuentas);
    expect(lista.map((r) => r.moneda)).toEqual(['USD', undefined]);
  });
});
