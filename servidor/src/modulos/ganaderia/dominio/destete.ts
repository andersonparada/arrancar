import type { Sexo } from './datos-del-animal.js';
import { DesteteNoCorresponde } from './errores-de-reproduccion.js';
import type { Especie } from './especies.js';

/** De qué categoría de cría se pasa a cuál al destetar, según el sexo. */
interface PasoDeDestete {
  de: string;
  a: string;
}

type DesteteDeLaEspecie = Record<Sexo, PasoDeDestete>;

const DESTETE_BOVINO: DesteteDeLaEspecie = {
  hembra: { de: 'ternera', a: 'destete_hembra' },
  macho: { de: 'ternero', a: 'destete_macho' },
};

/** Las especies cuyo destete sabe el sistema; las demás llegan con su paso (fase 2). */
const DESTETES: Readonly<Partial<Record<Especie, DesteteDeLaEspecie>>> = {
  bovino: DESTETE_BOVINO,
  bubalino: DESTETE_BOVINO,
};

/** Las categorías de cría de las especies con destete (`ternera`, `ternero`). */
export const CATEGORIAS_DE_CRIA: readonly string[] = [
  ...new Set(Object.values(DESTETES).flatMap((d) => Object.values(d).map((p) => p.de))),
];

/** Si el animal aún es una cría de su especie, es decir, si se le puede registrar el destete. */
export function esCriaPorDestetar(animal: { especie: Especie; sexo: Sexo; categoria: string }): boolean {
  return DESTETES[animal.especie]?.[animal.sexo]?.de === animal.categoria;
}

/**
 * La categoría a la que pasa la cría al destetarla (`destete_hembra` o `destete_macho`): solo se desteta a una cría que
 * aún lleva la categoría de cría de su especie (`ternera` o `ternero`).
 * @throws DesteteNoCorresponde si la especie no tiene destete en el sistema o el animal ya no es una cría.
 */
export function categoriaAlDestetar(animal: { especie: Especie; sexo: Sexo; categoria: string }): string {
  const paso = DESTETES[animal.especie]?.[animal.sexo];
  if (!paso) throw new DesteteNoCorresponde('El sistema aún no lleva el destete de esta especie.');
  if (animal.categoria !== paso.de)
    throw new DesteteNoCorresponde(`Solo se desteta a una cría (${paso.de}): este animal es ${animal.categoria}.`);
  return paso.a;
}
