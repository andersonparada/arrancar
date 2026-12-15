import { describe, expect, it } from 'vitest';
import { categoriaNoCorrespondeALaEdad, type AnimalParaRevisarCategoria } from './categoria-contra-la-edad.js';

const UMBRALES = { diasDeDestete: 240, mesesHembraDeReemplazo: 18, mesesMachoReproductor: 24 };
const CORTE = '2026-06-30';

const animal = (cambios: Partial<AnimalParaRevisarCategoria>): AnimalParaRevisarCategoria => ({
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  proposito: 'cria',
  fechaDeNacimiento: '2024-06-01',
  categoria: 'novilla',
  partos: 0,
  ...cambios,
});

const incoherente = (cambios: Partial<AnimalParaRevisarCategoria>) =>
  categoriaNoCorrespondeALaEdad(animal(cambios), CORTE, UMBRALES);

describe('la categoría contra la edad al corte', () => {
  it('la que corresponde a la edad no avisa', () => {
    expect(incoherente({})).toBe(false);
  });

  it('una hembra de 18 meses o más que sigue como ternera avisa', () => {
    expect(incoherente({ categoria: 'ternera' })).toBe(true);
  });

  it('una ternera de pocos meses marcada como vaca avisa', () => {
    expect(incoherente({ categoria: 'vaca', fechaDeNacimiento: '2026-03-01' })).toBe(true);
  });

  it('una vaca de edad de parir, aunque no tenga partos registrados, no avisa', () => {
    expect(incoherente({ categoria: 'vaca' })).toBe(false);
  });

  it('un macho no castrado de 3 años que sigue como ternero avisa; como toro, solo si es reproductor', () => {
    const macho = { sexo: 'macho' as const, fechaDeNacimiento: '2023-06-01' };
    expect(incoherente({ ...macho, categoria: 'ternero' })).toBe(true);
    expect(incoherente({ ...macho, categoria: 'torete' })).toBe(false);
    expect(incoherente({ ...macho, categoria: 'toro', proposito: 'reproductor' })).toBe(false);
  });

  it('sin fecha de nacimiento o con una especie sin reglas no se juzga', () => {
    expect(incoherente({ fechaDeNacimiento: null, categoria: 'ternera' })).toBe(false);
    expect(incoherente({ especie: 'porcino', categoria: 'lechon' })).toBe(false);
  });
});
