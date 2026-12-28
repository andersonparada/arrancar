import { describe, expect, it } from 'vitest';
import { categoriasDeLasEspecies, categoriasPara, nombreDeCategoria, NOMBRES_DE_ORIGEN } from './textos-de-animales';

describe('textos de animales', () => {
  it('ofrece a las hembras sus categorías y a los machos las suyas, por nombre', () => {
    expect(categoriasPara('bovino', 'hembra')).toEqual(['destete_hembra', 'novilla', 'ternera', 'vaca']);
    expect(categoriasPara('bovino', 'macho')).toContain('toro');
    expect(categoriasPara('bovino', 'macho')).not.toContain('vaca');
  });

  it('una especie que aún no se maneja no tiene categorías', () => {
    expect(categoriasPara('ave', 'hembra')).toEqual([]);
  });

  it('ofrece las de ovejas y caballos con sus nombres', () => {
    expect(categoriasPara('ovino', 'macho').map(nombreDeCategoria)).toEqual(['Borrego', 'Capón', 'Carnero', 'Cordero']);
    expect(categoriasPara('equino', 'hembra')).toEqual(['potranca', 'yegua']);
  });

  it('junta las categorías de varias especies sin repetir', () => {
    const todas = categoriasDeLasEspecies(['bovino', 'bubalino']);
    expect(new Set(todas).size).toBe(todas.length);
    expect(todas).toHaveLength(9);
  });

  it('nombra las categorías conocidas y vuelve legible una desconocida', () => {
    expect(nombreDeCategoria('destete_macho')).toBe('Destete (macho)');
    expect(nombreDeCategoria('cabra_lechera')).toBe('Cabra lechera');
  });

  it('nombra el origen de los animales que entran por compra o por parto', () => {
    expect([NOMBRES_DE_ORIGEN.compra, NOMBRES_DE_ORIGEN.nacimiento]).toEqual(['Compra', 'Nacimiento']);
  });
});
