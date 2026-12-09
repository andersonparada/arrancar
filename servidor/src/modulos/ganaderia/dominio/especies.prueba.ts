import { describe, expect, it } from 'vitest';
import { categoriasDe, esCategoriaDe, TODAS_LAS_CATEGORIAS } from './categorias.js';
import { CATALOGO_DE_ESPECIES, ESPECIES, ESPECIES_DE_LA_FASE_1, esEspecie } from './especies.js';
import { EspecieNoHabilitada, especiesUsables, exigirEspecieUsable } from './habilitacion-de-especies.js';
import { parametroDeEspecie } from './parametros-de-especie.js';

describe('el catálogo de especies', () => {
  it('tiene las nueve especies y cada una su entrada con su propia clave', () => {
    expect(ESPECIES).toHaveLength(9);
    for (const especie of ESPECIES) expect(CATALOGO_DE_ESPECIES[especie].clave).toBe(especie);
  });

  it('en la primera fase solo se manejan bovinos y búfalos', () => {
    expect([...ESPECIES_DE_LA_FASE_1]).toEqual(['bovino', 'bubalino']);
  });

  it('las aves van siempre por lote y los cerdos por animal y por lote', () => {
    expect(CATALOGO_DE_ESPECIES.ave.manejo).toBe('por_lote');
    expect(CATALOGO_DE_ESPECIES.porcino.manejo).toBe('mixta');
    expect(CATALOGO_DE_ESPECIES.porcino.destinoDeLasCrias).toBe('lote');
  });

  it('las mulas no se reproducen y las aves tampoco (la incubación queda fuera)', () => {
    expect(CATALOGO_DE_ESPECIES.mular.seReproduce).toBe(false);
    expect(CATALOGO_DE_ESPECIES.ave.seReproduce).toBe(false);
  });

  it('solo las especies de leche tienen lactancia que se ordeña', () => {
    const queOrdenan = ESPECIES.filter((especie) => CATALOGO_DE_ESPECIES[especie].ordena);

    expect(queOrdenan).toEqual(['bovino', 'bubalino', 'ovino', 'caprino']);
  });

  it('reconoce una especie válida', () => {
    expect(esEspecie('bovino')).toBe(true);
    expect(esEspecie('dragon')).toBe(false);
  });
});

describe('los parámetros por especie', () => {
  it('sin configuración toman los del catálogo', () => {
    expect(parametroDeEspecie('diasDeGestacion', 'bovino')).toBe(283);
    expect(parametroDeEspecie('diasDeGestacion', 'bubalino')).toBe(310);
    expect(parametroDeEspecie('diasDeDestete', 'porcino')).toBe(21);
  });

  it('lo configurado para la especie gana al catálogo, y solo para esa especie', () => {
    const configurado = { bovino: 280 };

    expect(parametroDeEspecie('diasDeGestacion', 'bovino', configurado)).toBe(280);
    expect(parametroDeEspecie('diasDeGestacion', 'bubalino', configurado)).toBe(310);
  });

  it('lo que la especie no usa es nulo', () => {
    expect(parametroDeEspecie('diasDeGestacion', 'ave')).toBeNull();
    expect(parametroDeEspecie('mesesMachoReproductor', 'caprino')).toBeNull();
  });
});

describe('las categorías', () => {
  it('bovinos y búfalos comparten sus nueve categorías', () => {
    expect(categoriasDe('bovino')).toEqual([
      'ternera',
      'destete_hembra',
      'novilla',
      'vaca',
      'ternero',
      'destete_macho',
      'torete',
      'novillo',
      'toro',
    ]);
    expect(categoriasDe('bubalino')).toEqual(categoriasDe('bovino'));
  });

  it('una especie que aún no se maneja no tiene categorías', () => {
    expect(categoriasDe('ave')).toEqual([]);
    expect(esCategoriaDe('porcino', 'cerda')).toBe(false);
  });

  it('valida el par especie y categoría', () => {
    expect(esCategoriaDe('bovino', 'vaca')).toBe(true);
    expect(esCategoriaDe('bovino', 'lechon')).toBe(false);
    expect(TODAS_LAS_CATEGORIAS).toHaveLength(9);
  });
});

describe('la habilitación de especies', () => {
  it('lo que la empresa configura se filtra por lo que el sistema sabe manejar', () => {
    expect(especiesUsables(['bovino', 'porcino', 'bubalino'])).toEqual(['bovino', 'bubalino']);
  });

  it('rechaza una especie no configurada o de la segunda fase', () => {
    expect(() => exigirEspecieUsable('bovino', ['bovino'])).not.toThrow();
    expect(() => exigirEspecieUsable('bubalino', ['bovino'])).toThrow(EspecieNoHabilitada);
    expect(() => exigirEspecieUsable('porcino', ['porcino'])).toThrow(EspecieNoHabilitada);
  });
});
