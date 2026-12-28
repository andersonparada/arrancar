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

const pequenos = (hembras: readonly string[], machos: readonly string[]): CategoriasDeEspecie => ({
  hembras,
  machos,
});

/**
 * Las categorías que puede llevar un animal (una fila por animal), de la más joven a la más madura. Las claves son
 * estables: los nombres que ve el usuario pueden cambiar sin migrar.
 */
export const CATEGORIAS_POR_ESPECIE: Readonly<Partial<Record<Especie, CategoriasDeEspecie>>> = {
  bovino: BOVINAS,
  bubalino: BOVINAS,
  ovino: pequenos(['cordera', 'borrega', 'oveja'], ['cordero', 'borrego', 'capon', 'carnero']),
  caprino: pequenos(['cabrita', 'cabra_de_reemplazo', 'cabra'], ['cabrito', 'macho_joven', 'castrado', 'macho_cabrio']),
  equino: pequenos(['potranca', 'yegua'], ['potro', 'caballo', 'semental']),
  asnal: pequenos(['cria_de_burro', 'burra'], ['cria_de_burro', 'burro', 'garanon']),
  mular: pequenos(['muleto', 'mula'], ['muleto', 'macho_mular']),
  porcino: pequenos(['primeriza', 'cerda'], ['verraco']),
};

/** Las categorías que solo existen en lotes por cabezas (cerdos y aves): ningún animal las lleva. */
export const CATEGORIAS_SOLO_DE_LOTE: Readonly<Partial<Record<Especie, readonly string[]>>> = {
  porcino: ['lechon', 'destetado', 'cerdo_de_engorde'],
  ave: ['pollo_de_engorde', 'pollita', 'polla', 'gallina', 'gallo', 'otra_ave'],
};

/** Las categorías de las recién nacidas: solo en ellas se anota «Nacieron». */
export const CATEGORIAS_DE_CRIA: Readonly<Record<Especie, readonly string[]>> = {
  bovino: ['ternera', 'ternero'],
  bubalino: ['ternera', 'ternero'],
  porcino: ['lechon'],
  ovino: ['cordera', 'cordero'],
  caprino: ['cabrita', 'cabrito'],
  ave: ['pollo_de_engorde', 'pollita', 'otra_ave'],
  equino: ['potranca', 'potro'],
  asnal: ['cria_de_burro'],
  mular: ['muleto'],
};

export const esCategoriaDeCria = (especie: Especie, categoria: string): boolean =>
  CATEGORIAS_DE_CRIA[especie].includes(categoria);

/** Las categorías de un animal de la especie, hembras y luego machos, sin repetir (vacío si no lleva animales). */
export function categoriasDe(especie: Especie): string[] {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  return categorias ? [...new Set([...categorias.hembras, ...categorias.machos])] : [];
}

export const esCategoriaDe = (especie: Especie, categoria: string): boolean =>
  categoriasDe(especie).includes(categoria);

/** Las categorías de las cabezas de un lote: las de sus animales y las que solo existen por lote. */
export const categoriasDeLote = (especie: Especie): string[] => [
  ...new Set([...categoriasDe(especie), ...(CATEGORIAS_SOLO_DE_LOTE[especie] ?? [])]),
];

/** La categoría existe para la especie y corresponde al sexo del animal (las hembras y los machos tienen las suyas). */
export function esCategoriaDeSexo(especie: Especie, sexo: 'hembra' | 'macho', categoria: string): boolean {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  if (!categorias) return false;
  return (sexo === 'hembra' ? categorias.hembras : categorias.machos).includes(categoria);
}

type Par = readonly [Especie, string];

/** Los pares `(especie, categoría)` válidos de un animal: de aquí sale el `check` de `animales`. */
export const PARES_DE_ESPECIE_Y_CATEGORIA: readonly Par[] = (Object.keys(CATEGORIAS_POR_ESPECIE) as Especie[]).flatMap(
  (especie) => categoriasDe(especie).map((categoria) => [especie, categoria] as const),
);

/** Los de una línea de conteo: los de animales y los que solo existen en lotes. */
export const PARES_DE_ESPECIE_Y_CATEGORIA_DE_CONTEO: readonly Par[] = [
  ...PARES_DE_ESPECIE_Y_CATEGORIA,
  ...(Object.entries(CATEGORIAS_SOLO_DE_LOTE) as [Especie, readonly string[]][]).flatMap(([especie, categorias]) =>
    categorias.map((categoria) => [especie, categoria] as const),
  ),
];

/** Las categorías de todas las especies, sin repetir: lo que valida el historial de categorías. */
export const TODAS_LAS_CATEGORIAS: readonly string[] = [
  ...new Set(PARES_DE_ESPECIE_Y_CATEGORIA_DE_CONTEO.map(([, categoria]) => categoria)),
];
