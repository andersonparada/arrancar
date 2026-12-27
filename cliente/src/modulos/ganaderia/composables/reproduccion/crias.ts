import type { Especie } from '../especies';

/** La categoría de cría (hembra y macho) de las especies cuyo destete cambia la categoría. */
const CRIAS: Partial<Record<Especie, readonly string[]>> = {
  bovino: ['ternero', 'ternera'],
  bubalino: ['ternero', 'ternera'],
  ovino: ['cordero', 'cordera'],
  caprino: ['cabrito', 'cabrita'],
};

const TODAS: readonly string[] = [...new Set(Object.values(CRIAS).flat())];

/** Si la categoría es la de una cría sin destetar (el servidor decide si el destete se puede hacer). */
export const esCria = (categoria: string): boolean => TODAS.includes(categoria);

/** Las categorías que se piden al servidor para encontrar a las crías de las especies que la empresa maneja. */
export const categoriasDeCriaABuscar = (especies: readonly Especie[]): string[] => [
  ...new Set(especies.flatMap((especie) => CRIAS[especie] ?? [])),
];
