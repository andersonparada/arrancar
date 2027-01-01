import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatearCantidadDeInventario, formatearMes, formatearNit, formatearTipoDeCambio } from './formato';

describe('formatearTipoDeCambio', () => {
  it('muestra al menos 5 decimales y quita los ceros sobrantes', () => {
    expect(formatearTipoDeCambio('7.64489000')).toBe('7.64489');
    expect(formatearTipoDeCambio('7.6')).toBe('7.60000');
    expect(formatearTipoDeCambio('0.0512')).toBe('0.05120');
    expect(formatearTipoDeCambio('8')).toBe('8.00000');
  });

  it('conserva los decimales reales cuando son más de 5', () => {
    expect(formatearTipoDeCambio('0.05123456')).toBe('0.05123456');
    expect(formatearTipoDeCambio('0.00005100')).toBe('0.000051');
  });

  it('sin valor muestra una raya', () => {
    expect(formatearTipoDeCambio(null)).toBe('—');
    expect(formatearTipoDeCambio('')).toBe('—');
    expect(formatearTipoDeCambio('abc')).toBe('—');
  });
});

describe('formatearNit', () => {
  it('separa el dígito verificador con un guion', () => {
    expect(formatearNit('1234567')).toBe('123456-7');
    expect(formatearNit('1234567k')).toBe('1234567-K');
  });

  it('deja igual «CF», lo que ya trae guion y lo vacío', () => {
    expect(formatearNit('CF')).toBe('CF');
    expect(formatearNit('1234567-8')).toBe('1234567-8');
    expect(formatearNit(null)).toBe('');
    expect(formatearNit(undefined)).toBe('');
  });
});

describe('formatearMes', () => {
  it('escribe el mes con su nombre y el año', () => {
    expect(formatearMes('2026-08-01')).toBe('agosto 2026');
    expect(formatearMes('2026-12')).toBe('diciembre 2026');
  });

  it('lo que no es fecha da una raya', () => {
    expect(formatearMes(null)).toBe('—');
    expect(formatearMes('2026-13-01')).toBe('—');
  });
});

describe('formatearCantidadDeInventario', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice el nombre de la unidad como se habla', () => {
    expect(formatearCantidadDeInventario('121.6071', 'Libra')).toBe('121.6071 libras');
    expect(formatearCantidadDeInventario('1.0000', 'Libra')).toBe('1.00 libra');
  });

  it('deja el símbolo como está, y sin unidad solo la cifra', () => {
    expect(formatearCantidadDeInventario('2.5', 'lb')).toBe('2.50 lb');
    expect(formatearCantidadDeInventario('3', 'gal')).toBe('3.00 gal');
    expect(formatearCantidadDeInventario('3')).toBe('3.00');
  });
});
