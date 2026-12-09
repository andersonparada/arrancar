import { describe, expect, it } from 'vitest';
import { conEspecie, especiesParaElegir, nombresDeEspecies, opcionesDeEspecie } from './especies';

describe('especies de Ganadería', () => {
  it('ofrece las habilitadas y, al editar, las que el registro ya tiene, en el orden del catálogo', () => {
    expect(especiesParaElegir(['bubalino', 'bovino'])).toEqual(['bovino', 'bubalino']);
    expect(especiesParaElegir(['bovino'], ['porcino', 'bovino'])).toEqual(['bovino', 'porcino']);
  });

  it('la raza de una especie ya no habilitada la conserva entre las opciones', () => {
    expect(Object.keys(opcionesDeEspecie(['bovino'], 'ovino'))).toEqual(['bovino', 'ovino']);
    expect(Object.keys(opcionesDeEspecie(['bovino']))).toEqual(['bovino']);
  });

  it('nombra las especies en una línea o avisa que no hay ninguna', () => {
    expect(nombresDeEspecies(['bubalino', 'bovino'])).toBe('Bovinos, Búfalos');
    expect(nombresDeEspecies([])).toBe('Sin especies');
  });

  it('marcar y desmarcar no toca las demás ni repite', () => {
    expect(conEspecie(['bovino'], 'bubalino', true)).toEqual(['bovino', 'bubalino']);
    expect(conEspecie(['bovino', 'bubalino'], 'bovino', true)).toEqual(['bovino', 'bubalino']);
    expect(conEspecie(['bovino', 'bubalino'], 'bovino', false)).toEqual(['bubalino']);
  });
});
