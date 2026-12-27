import { describe, expect, it } from 'vitest';
import {
  kilosALibras,
  librasAKilos,
  pesoEscritoEnKilos,
  pesoParaMostrar,
  precioPorKilo,
  precioPorUnidad,
  unidadDePesoValida,
} from './conversion-de-peso';

describe('conversión de peso', () => {
  it('convierte kilos a libras y libras a kilos con dos decimales', () => {
    expect(kilosALibras(100)).toBe(220.46);
    expect(librasAKilos(1000)).toBe(453.59);
  });

  it('lo escrito en libras vuelve igual al mostrarlo', () => {
    for (const libras of [850, 1000, 850.5, 1, 2204.62, 437]) expect(kilosALibras(librasAKilos(libras))).toBe(libras);
    expect(librasAKilos(850)).toBe(385.55);
  });

  it('el precio escrito por libra se guarda por kilo y vuelve igual', () => {
    expect(precioPorKilo('12.50', 'lb')).toBe('27.5578');
    expect(precioPorUnidad('27.5578', 'lb')).toBe('12.5');
    expect(precioPorKilo('27.50', 'kg')).toBe('27.50');
    expect(precioPorUnidad('27.5000', 'kg')).toBe('27.5000');
  });

  it('muestra el peso guardado en kilos en la unidad de la empresa', () => {
    expect(pesoParaMostrar(450, 'lb')).toBe(992.08);
    expect(pesoParaMostrar(450, 'kg')).toBe(450);
  });

  it('lo escrito en libras se guarda en kilos; entiende la coma de miles y no adivina una coma mal puesta', () => {
    expect(pesoEscritoEnKilos('1,000', 'kg')).toBe(1000);
    expect(pesoEscritoEnKilos('1,5', 'kg')).toBeNull();
    expect(pesoEscritoEnKilos('992.08', 'lb')).toBe(450);
    expect(pesoEscritoEnKilos(' 450.5 ', 'kg')).toBe(450.5);
  });

  it('un peso vacío, cero, negativo o que no es número no se acepta', () => {
    for (const texto of ['', '  ', '0', '-3', 'abc']) expect(pesoEscritoEnKilos(texto, 'kg')).toBeNull();
  });

  it('una unidad desconocida cae en libras', () => {
    expect(unidadDePesoValida('kg')).toBe('kg');
    expect(unidadDePesoValida('stone')).toBe('lb');
    expect(unidadDePesoValida(undefined)).toBe('lb');
  });
});

describe('un peso con decimales de más (NUM-2)', () => {
  it('no se redondea: no se acepta', () => {
    expect(pesoEscritoEnKilos('12.345', 'kg')).toBeNull();
    expect(pesoEscritoEnKilos('992.085', 'lb')).toBeNull();
    expect(pesoEscritoEnKilos('12.340', 'kg')).toBe(12.34);
  });
});
