import { describe, expect, it } from 'vitest';
import { categoriaSinDuda } from './categoria-que-se-pide.js';
import { CategoriaObligatoria } from './errores-de-animales.js';

describe('categoría que se pide', () => {
  it.each([
    ['novilla', '«Vaca»; si no, «Novilla»'],
    ['primeriza', '«Cerda»; si no, «Primeriza»'],
    ['borrega', '«Oveja»; si no, «Borrega»'],
    ['cabra_de_reemplazo', '«Cabra»; si no, «Cabra de reemplazo»'],
    ['torete', '«Toro»; si no, «Torete»'],
  ])('«%s» deja duda y se pide, nombrando las dos', (propuesta, nombres) => {
    expect(() => categoriaSinDuda(propuesta)).toThrow(CategoriaObligatoria);
    expect(() => categoriaSinDuda(propuesta)).toThrow(nombres);
  });

  it.each(['ternera', 'destete_hembra', 'ternero', 'destete_macho', 'novillo', 'verraco'])(
    '«%s» se propone',
    (propuesta) => expect(categoriaSinDuda(propuesta)).toBe(propuesta),
  );

  it('sin propuesta se pide la categoría o el nacimiento', () => {
    expect(() => categoriaSinDuda(null)).toThrow('fecha de nacimiento');
  });
});
