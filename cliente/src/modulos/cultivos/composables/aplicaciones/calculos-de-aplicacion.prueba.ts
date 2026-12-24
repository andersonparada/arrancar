import { describe, expect, it } from 'vitest';
import {
  carenciaHasta,
  dosisPorManzana,
  metrosPorManzana,
  numeroDeCantidad,
  recomendadaPorManzana,
  sumarDias,
} from './calculos-de-aplicacion';

const factores = { metrosPorVara: 0.8, varasCuadradasPorManzana: 10_000, varasCuadradasPorCaballeria: 640_000 };

describe('dosis por manzana', () => {
  it('una manzana mide las varas cuadradas por los metros de la vara al cuadrado', () => {
    expect(metrosPorManzana(factores)).toBeCloseTo(6400);
  });

  it('reparte la cantidad entre las manzanas tratadas', () => {
    expect(dosisPorManzana('3', 3200, factores)).toBeCloseTo(6);
  });

  it('sin cantidad o sin área no hay dosis', () => {
    expect(dosisPorManzana('', 3200, factores)).toBeNull();
    expect(dosisPorManzana('2', null, factores)).toBeNull();
    expect(dosisPorManzana('2', 0, factores)).toBeNull();
  });

  it('pasa la dosis recomendada de hectárea a manzana', () => {
    expect(recomendadaPorManzana('1', factores)).toBeCloseTo(0.64);
    expect(recomendadaPorManzana(null, factores)).toBeNull();
  });

  it('entiende la coma de miles y no adivina una coma mal puesta, y rechaza lo que no es positivo', () => {
    expect(numeroDeCantidad('1,000')).toBe(1000);
    expect(numeroDeCantidad('1,5')).toBeNull();
    expect(numeroDeCantidad('2.5')).toBe(2.5);
    expect(numeroDeCantidad('0')).toBeNull();
    expect(numeroDeCantidad('abc')).toBeNull();
  });
});

describe('carencia', () => {
  it('suma días cruzando el fin de mes y de año', () => {
    expect(sumarDias('2026-12-20', 25)).toBe('2027-01-14');
  });

  it('es la mayor fecha de todos los insumos y se ignoran los que no la tienen', () => {
    expect(carenciaHasta('2026-12-20', [7, null, 25, 0])).toBe('2027-01-14');
  });

  it('sin días de carencia no hay fecha', () => {
    expect(carenciaHasta('2026-12-20', [null, 0])).toBeNull();
  });
});
