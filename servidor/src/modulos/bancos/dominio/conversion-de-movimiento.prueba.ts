import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { convertirMonto, enQuetzales, tipoDeCambioDeducido } from './conversion-de-movimiento.js';
import { repartirPorMayorResiduo } from './reparto-en-quetzales.js';

describe('enQuetzales', () => {
  it('es el mismo monto, con tipo 1 y sin fecha de publicación', () => {
    expect(enQuetzales('100.5')).toEqual({
      moneda: 'GTQ',
      tipoDeCambio: '1',
      montoEnQuetzales: '100.50',
      fechaDelTipoDeCambio: null,
    });
  });
});

describe('convertirMonto', () => {
  const tipo = TipoDeCambio.crear('7.64489');

  it('convierte con aritmética entera y redondea desde la mitad', () => {
    expect(convertirMonto('100.00', { moneda: 'USD', tipo, fechaDelTipo: '2026-01-15' })).toEqual({
      moneda: 'USD',
      tipoDeCambio: '7.64489',
      montoEnQuetzales: '764.49',
      fechaDelTipoDeCambio: '2026-01-15',
    });
    expect(convertirMonto('0.01', { moneda: 'USD', tipo, fechaDelTipo: null }).montoEnQuetzales).toBe('0.08');
  });

  it('un tipo acordado no lleva fecha de publicación', () => {
    expect(convertirMonto('10.00', { moneda: 'EUR', tipo, fechaDelTipo: null }).fechaDelTipoDeCambio).toBeNull();
  });
});

describe('tipoDeCambioDeducido', () => {
  it('es los quetzales entre el monto, con 8 decimales', () => {
    expect(tipoDeCambioDeducido('770.00', '100.00')?.valor).toBe('7.7');
    expect(tipoDeCambioDeducido('100.00', '3.00')?.valor).toBe('33.33333333');
  });

  it('es nulo si no se puede dividir o no cabe', () => {
    expect(tipoDeCambioDeducido('100.00', '0.00')).toBeNull();
    expect(tipoDeCambioDeducido('0.00', '100.00')).toBeNull();
  });
});

describe('repartirPorMayorResiduo', () => {
  it('reparte en proporción y la suma cuadra siempre con el total', () => {
    const partes = [3333, 3333, 3334];
    const reparto = repartirPorMayorResiduo(partes, 76_449);

    expect(reparto.reduce((suma, parte) => suma + parte, 0)).toBe(76_449);
    expect(reparto).toEqual([25_481, 25_480, 25_488]);
  });

  it('con el mismo total devuelve las mismas partes', () => {
    expect(repartirPorMayorResiduo([100, 250, 650], 1000)).toEqual([100, 250, 650]);
  });

  it('los centavos que sobran van a las partes de mayor residuo, y a igualdad a la primera', () => {
    expect(repartirPorMayorResiduo([1, 1, 1], 100)).toEqual([34, 33, 33]);
    expect(repartirPorMayorResiduo([1, 2], 100)).toEqual([33, 67]);
  });

  it('exige partes que sumen más que cero', () => {
    expect(() => repartirPorMayorResiduo([0, 0], 100)).toThrow(RangeError);
  });
});
