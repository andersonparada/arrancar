import type { Especie } from './especies.js';

/** Las categorías de un animal según su sexo (`docs/modulos/diseno-ganaderia.md` §22.3). */
export interface CategoriasDeEspecie {
  hembras: readonly string[];
  machos: readonly string[];
}

const BOVINAS: CategoriasDeEspecie = {
  hembras: ['ternera', 'destete_hembra', 'novilla', 'vaca'],
  machos: ['ternero', 'destete_macho', 'torete', 'novillo', 'toro'],
};

/**
 * Categorías de las especies que la primera fase maneja; las de las demás entran por migración en el paso de
 * cada especie. Las claves son estables: los nombres que ve el usuario pueden cambiar sin migrar.
 */
export const CATEGORIAS_POR_ESPECIE: Readonly<Partial<Record<Especie, CategoriasDeEspecie>>> = {
  bovino: BOVINAS,
  bubalino: BOVINAS,
};

/** Todas las categorías de la especie, hembras y luego machos (vacío si la especie aún no se maneja). */
export function categoriasDe(especie: Especie): string[] {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  return categorias ? [...categorias.hembras, ...categorias.machos] : [];
}

export const esCategoriaDe = (especie: Especie, categoria: string): boolean =>
  categoriasDe(especie).includes(categoria);

/** La categoría existe para la especie y corresponde al sexo del animal (las hembras y los machos tienen las suyas). */
export function esCategoriaDeSexo(especie: Especie, sexo: 'hembra' | 'macho', categoria: string): boolean {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  if (!categorias) return false;
  return (sexo === 'hembra' ? categorias.hembras : categorias.machos).includes(categoria);
}

/** Los pares `(especie, categoría)` válidos: de aquí sale el `check` de `animales`. */
export const PARES_DE_ESPECIE_Y_CATEGORIA: readonly (readonly [Especie, string])[] = (
  Object.keys(CATEGORIAS_POR_ESPECIE) as Especie[]
).flatMap((especie) => categoriasDe(especie).map((categoria) => [especie, categoria] as const));

/** Las categorías de todas las especies manejadas, sin repetir: lo que valida el historial de categorías. */
export const TODAS_LAS_CATEGORIAS: readonly string[] = [
  ...new Set(Object.values(CATEGORIAS_POR_ESPECIE).flatMap((c) => [...c.hembras, ...c.machos])),
];
