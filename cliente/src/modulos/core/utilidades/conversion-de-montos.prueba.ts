import { describe, expect, it } from 'vitest';
import {
  aCentavos,
  aMoneda,
  aQuetzales,
  centavosATexto,
  repartirPorMayorResiduo,
  tipoEscalado,
} from './conversion-de-montos';

const tipo = (texto: string): bigint => tipoEscalado(texto)!;

describe('tipoEscalado', () => {
  it('escala el tipo a 8 decimales', () => {
    expect(tipoEscalado('7.64489')).toBe(764489000n);
    expect(tipoEscalado('8')).toBe(800000000n);
  });
  it('rechaza lo que no es un tipo', () => {
    for (const texto of ['0', '0.00000000', 'abc', '-1', '1.123456789', '']) expect(tipoEscalado(texto)).toBeNull();
  });
});

describe('aCentavos y centavosATexto', () => {
  it('van y vienen sin perder centavos', () => {
    expect(aCentavos('1234.5')).toBe(123450);
    expect(aCentavos('-0.07')).toBe(-7);
    expect(centavosATexto(123456)).toBe('1234.56');
    expect(centavosATexto(-7)).toBe('-0.07');
  });
  it('rechaza más de dos decimales o texto', () => {
    expect(aCentavos('1.234')).toBeNull();
    expect(aCentavos('abc')).toBeNull();
  });
});

describe('aQuetzales y aMoneda', () => {
  it('convierte con el tipo en quetzales por unidad', () => {
    expect(aQuetzales(10000, tipo('7.64489'))).toBe(76449);
    expect(aMoneda(76449, tipo('7.64489'))).toBe(10000);
  });
  it('redondea desde la mitad, alejándose de cero', () => {
    expect(aQuetzales(1, tipo('7.5'))).toBe(8);
    expect(aQuetzales(-1, tipo('7.5'))).toBe(-8);
    expect(aQuetzales(1, tipo('7.4'))).toBe(7);
  });
});

describe('repartirPorMayorResiduo', () => {
  it('la suma cuadra al centavo', () => {
    const partes = repartirPorMayorResiduo(100, [1, 1, 1]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(100);
    expect(partes).toEqual([34, 33, 33]);
  });
  it('da el centavo sobrante al mayor residuo', () => {
    expect(repartirPorMayorResiduo(10, [1, 2, 7])).toEqual([1, 2, 7]);
    expect(repartirPorMayorResiduo(5, [3, 3, 4])).toEqual([2, 1, 2]);
  });
  it('sin pesos devuelve ceros', () => {
    expect(repartirPorMayorResiduo(100, [0, 0])).toEqual([0, 0]);
    expect(repartirPorMayorResiduo(100, [])).toEqual([]);
  });
});
