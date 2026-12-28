import { describe, expect, it } from 'vitest';
import { categoriasDe, esCategoriaDe, TODAS_LAS_CATEGORIAS } from './categorias.js';
import { CATALOGO_DE_ESPECIES, ESPECIES, ESPECIES_MANEJADAS, ESPECIES_POR_OMISION, esEspecie } from './especies.js';
import {
  EspecieNoHabilitada,
  EspecieSinAnimales,
  especiesUsables,
  exigirEspecieConAnimales,
  exigirEspecieUsable,
} from './habilitacion-de-especies.js';
import { parametroDeEspecie } from './parametros-de-especie.js';

describe('el catálogo de especies', () => {
  it('tiene las nueve especies y cada una su entrada con su propia clave', () => {
    expect(ESPECIES).toHaveLength(9);
    for (const especie of ESPECIES) expect(CATALOGO_DE_ESPECIES[especie].clave).toBe(especie);
  });

  it('se manejan las nueve, y por omisión solo bovinos y búfalos', () => {
    expect([...ESPECIES_MANEJADAS]).toEqual([...ESPECIES]);
    expect([...ESPECIES_POR_OMISION]).toEqual(['bovino', 'bubalino']);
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
    expect(parametroDeEspecie('mesesMachoReproductor', 'caprino')).toBe(12);
    expect(parametroDeEspecie('mesesDeAdulto', 'equino')).toBe(36);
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

  it('las aves no llevan animales y por eso no tienen categorías de animal', () => {
    expect(categoriasDe('ave')).toEqual([]);
    expect(esCategoriaDe('porcino', 'lechon')).toBe(false);
  });

  it.each([
    ['ovino', ['cordera', 'borrega', 'oveja', 'cordero', 'borrego', 'capon', 'carnero']],
    ['caprino', ['cabrita', 'cabra_de_reemplazo', 'cabra', 'cabrito', 'macho_joven', 'castrado', 'macho_cabrio']],
    ['equino', ['potranca', 'yegua', 'potro', 'caballo', 'semental']],
    ['asnal', ['cria_de_burro', 'burra', 'burro', 'garanon']],
    ['mular', ['muleto', 'mula', 'macho_mular']],
  ] as const)('%s tiene sus categorías, sin repetidas', (especie, categorias) => {
    expect(categoriasDe(especie)).toEqual(categorias);
  });

  it('valida el par especie y categoría', () => {
    expect(esCategoriaDe('bovino', 'vaca')).toBe(true);
    expect(esCategoriaDe('bovino', 'lechon')).toBe(false);
    expect(new Set(TODAS_LAS_CATEGORIAS).size).toBe(TODAS_LAS_CATEGORIAS.length);
    expect(TODAS_LAS_CATEGORIAS).toContain('gallina');
  });
});

describe('la habilitación de especies', () => {
  it('la empresa usa las que configuró', () => {
    expect(especiesUsables(['bovino', 'porcino', 'ovino', 'ave'])).toEqual(['bovino', 'porcino', 'ovino', 'ave']);
  });

  it('rechaza una especie no configurada', () => {
    expect(() => exigirEspecieUsable('bovino', ['bovino'])).not.toThrow();
    expect(() => exigirEspecieUsable('bubalino', ['bovino'])).toThrow(EspecieNoHabilitada);
    expect(() => exigirEspecieUsable('porcino', ['bovino'])).toThrow(EspecieNoHabilitada);
  });

  it('las aves no se registran animal por animal; los cerdos sí', () => {
    expect(() => exigirEspecieConAnimales('porcino')).not.toThrow();
    expect(() => exigirEspecieConAnimales('ave')).toThrow(EspecieSinAnimales);
  });
});
