import type { Sexo } from './datos-del-animal.js';
import { DesteteNoCorresponde } from './errores-de-reproduccion.js';
import { MENSAJE_DE_REPRODUCCION_PENDIENTE, reproduccionPendiente, type Especie } from './especies.js';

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

/** Las especies en que el destete cambia la categoría; en caballos, burros y mulas no la cambia. */
const DESTETES: Readonly<Partial<Record<Especie, DesteteDeLaEspecie>>> = {
  bovino: DESTETE_BOVINO,
  bubalino: DESTETE_BOVINO,
  ovino: { hembra: { de: 'cordera', a: 'borrega' }, macho: { de: 'cordero', a: 'borrego' } },
  caprino: { hembra: { de: 'cabrita', a: 'cabra_de_reemplazo' }, macho: { de: 'cabrito', a: 'macho_joven' } },
};

/** Las categorías de cría de las especies con destete (`ternera`, `cordero`…). */
export const CATEGORIAS_DE_CRIA: readonly string[] = [
  ...new Set(Object.values(DESTETES).flatMap((d) => Object.values(d).map((p) => p.de))),
];

/** Si el animal aún es una cría de su especie, es decir, si se le puede registrar el destete. */
export function esCriaPorDestetar(animal: { especie: Especie; sexo: Sexo; categoria: string }): boolean {
  return DESTETES[animal.especie]?.[animal.sexo]?.de === animal.categoria;
}

/**
 * La categoría a la que pasa la cría al destetarla (`destete_hembra`, `borrego`…): solo se desteta a una cría que
 * aún lleva la categoría de cría de su especie.
 * @throws DesteteNoCorresponde si la especie no tiene destete en el sistema o el animal ya no es una cría.
 */
export function categoriaAlDestetar(animal: { especie: Especie; sexo: Sexo; categoria: string }): string {
  if (reproduccionPendiente(animal.especie)) throw new DesteteNoCorresponde(MENSAJE_DE_REPRODUCCION_PENDIENTE);
  const paso = DESTETES[animal.especie]?.[animal.sexo];
  if (!paso)
    throw new DesteteNoCorresponde(
      'En caballos, burros y mulas el destete no cambia la categoría: anótelo en las observaciones del animal.',
    );
  if (animal.categoria !== paso.de)
    throw new DesteteNoCorresponde(`Solo se desteta a una cría (${paso.de}): este animal es ${animal.categoria}.`);
  return paso.a;
}
