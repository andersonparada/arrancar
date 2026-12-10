import type { Animal } from '../../servicios/animales.api';

/** Lo que hace falta saber de un animal para elegirlo en una lista y moverlo. */
export type AnimalElegible = Pick<
  Animal,
  | 'id'
  | 'arete'
  | 'nombre'
  | 'categoria'
  | 'localidadId'
  | 'localidadNombre'
  | 'parcelaNombre'
  | 'loteId'
  | 'loteNombre'
>;

/** Cuántos animales muestra la búsqueda; si hay más, se pide escribir más del arete. */
export const MAXIMO_DE_RESULTADOS = 50;

export const estaElegido = (elegidos: readonly AnimalElegible[], id: string): boolean =>
  elegidos.some((animal) => animal.id === id);

/** Marca o desmarca un animal sin tocar los demás ni repetirlo. */
export const alternarAnimal = (elegidos: readonly AnimalElegible[], animal: AnimalElegible): AnimalElegible[] =>
  estaElegido(elegidos, animal.id) ? elegidos.filter((otro) => otro.id !== animal.id) : [...elegidos, animal];

/** Agrega los que faltan (para «elegir todos los que se ven»). */
export const agregarAnimales = (elegidos: readonly AnimalElegible[], nuevos: readonly AnimalElegible[]) => [
  ...elegidos,
  ...nuevos.filter((animal) => !estaElegido(elegidos, animal.id)),
];

/** Si los animales elegidos están en más de una finca: un traslado sale de una sola finca. */
export const hayVariasFincas = (elegidos: readonly AnimalElegible[]): boolean =>
  new Set(elegidos.map((animal) => animal.localidadId)).size > 1;

/** Cómo se lee un animal en la lista de elegidos: el arete o el nombre, y la categoría. */
export const rotuloDeAnimal = (animal: Pick<AnimalElegible, 'arete' | 'nombre'>): string =>
  animal.arete ?? animal.nombre ?? 'Sin arete';

/** Cuántos de los elegidos están hoy en otro lote (al mover o agregar salen de él). */
export const enOtroLote = (elegidos: readonly AnimalElegible[], loteId: string | null): number =>
  elegidos.filter((animal) => animal.loteId !== null && animal.loteId !== loteId).length;
