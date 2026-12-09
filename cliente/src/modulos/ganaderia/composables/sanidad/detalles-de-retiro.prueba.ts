import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import { clasesDeRetiro, detallesDeRetiro, tituloDeAnimalEnRetiro } from './detalles-de-retiro';

const animal: AnimalEnRetiro = {
  animalId: 'a1',
  arete: '101',
  localidadId: 'f1',
  retiroDeLecheHasta: null,
  retiroDeCarneHasta: '2026-12-29',
};

beforeEach(() => setActivePinia(createPinia()));

describe('lista «En retiro»', () => {
  it('titula por arete y, sin arete, lo dice', () => {
    expect(tituloDeAnimalEnRetiro(animal)).toBe('Arete 101');
    expect(tituloDeAnimalEnRetiro({ ...animal, arete: null })).toBe('Animal sin arete');
  });

  it('nombra las clases de retiro que tiene', () => {
    expect(clasesDeRetiro(animal)).toBe('Carne');
    expect(clasesDeRetiro({ ...animal, retiroDeLecheHasta: '2026-12-10' })).toBe('Carne y Leche');
  });

  it('solo muestra las fechas de los retiros que tiene', () => {
    expect(detallesDeRetiro(animal, 'Finca Uno').map((detalle) => detalle.etiqueta)).toEqual([
      'Finca',
      'Carne: no vender hasta el (inclusive)',
    ]);
    const ambos = detallesDeRetiro({ ...animal, retiroDeLecheHasta: '2026-12-10' }, 'Finca Uno');
    expect(ambos).toHaveLength(3);
  });
});
