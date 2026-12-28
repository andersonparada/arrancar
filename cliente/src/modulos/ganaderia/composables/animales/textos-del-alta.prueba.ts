import { describe, expect, it } from 'vitest';
import { ayudaDelArete, opcionDeProponerCategoria } from './textos-de-animales';

describe('textos para cargar el hato', () => {
  it('la ayuda del arete propone el número provisional y no dice que lo deje vacío', () => {
    expect(ayudaDelArete('bovino')).toContain('SA-001');
    expect(ayudaDelArete('porcino')).not.toContain('vacío');
    expect(ayudaDelArete('equino')).toContain('escriba el nombre');
  });

  it('proponer la categoría se ofrece para las crías y los destetes', () => {
    expect(opcionDeProponerCategoria('bovino')).toBe('Proponerla por la edad (terneros y destetes)');
    expect(opcionDeProponerCategoria('ovino')).toBe('Proponerla por la edad (crías y destetes)');
  });
});
