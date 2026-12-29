import { describe, expect, it } from 'vitest';
import { ayudaDeTipo, conNombresDeReceta, nombresDeDescarga, preguntaDeDescarga } from './nombres-de-producto';

describe('nombres de un producto', () => {
  it('con recetas, el platillo se llama «Se hace aquí (con receta)»', () => {
    expect(conNombresDeReceta({ platillo: 'Platillo', servicio: 'Servicio' }, true)).toEqual({
      platillo: 'Se hace aquí (con receta)',
      servicio: 'Servicio',
    });
    expect(preguntaDeDescarga(true)).toBe('¿Cuándo lo hace?');
    expect(Object.values(nombresDeDescarga(true))).toEqual(['Antes, y sale de bodega', 'Al momento de venderlo']);
  });

  it('sin recetas no las nombra ni agrega el platillo donde no estaba', () => {
    expect(conNombresDeReceta({ platillo: 'Platillo' }, false)).toEqual({ platillo: 'Platillo' });
    expect(conNombresDeReceta({ servicio: 'Servicio' }, true)).toEqual({ servicio: 'Servicio' });
    expect(ayudaDeTipo('platillo', false)).not.toContain('receta');
  });
});
