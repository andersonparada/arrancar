import { CATALOGO_DE_ESPECIES, type Especie, type ParametrosDeEspecie } from './especies.js';

/** Lo que la configuración (empresa o instalación) dice por especie; lo que no dice lo pone el catálogo. */
export type ValoresPorEspecie = Partial<Record<Especie, number>>;

/**
 * El parámetro de una especie: el valor configurado si lo hay y, si no, el del catálogo (`null` si la especie no
 * lo usa, por ejemplo la gestación de las aves). Ningún cálculo del dominio lleva un número fijo por especie.
 */
export function parametroDeEspecie(
  clave: keyof ParametrosDeEspecie,
  especie: Especie,
  configurado: ValoresPorEspecie = {},
): number | null {
  return configurado[especie] ?? CATALOGO_DE_ESPECIES[especie][clave];
}
