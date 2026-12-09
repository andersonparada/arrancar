import { CATEGORIAS_POR_ESPECIE } from './categorias.js';
import type { Proposito, Sexo } from './datos-del-animal.js';
import { diasEntre, mesesCumplidos } from './edad.js';
import type { Especie } from './especies.js';

/** Los umbrales de cada especie (del catálogo o de la configuración); `null` si la especie no los usa. */
export interface UmbralesDeCategoria {
  diasDeDestete: number | null;
  mesesHembraDeReemplazo: number | null;
  mesesMachoReproductor: number | null;
}

/** Lo que el dominio sabe del animal para proponerle categoría. */
export interface DatosParaProponerCategoria {
  especie: Especie;
  sexo: Sexo;
  castrado: boolean;
  proposito: Proposito;
  fechaDeNacimiento: string | null;
  categoriaActual: string;
  /** Partos que ha tenido (los lleva Reproducción, GAN-6; mientras tanto, 0). */
  partos: number;
  hoy: string;
}

/** Lo que se evalúa en cada regla: el animal, su edad y los umbrales de su especie. */
interface Evaluado {
  animal: DatosParaProponerCategoria;
  dias: number;
  meses: number;
  umbrales: UmbralesDeCategoria;
}

/** Una regla: si se cumple, el animal de ese sexo pasa a esa categoría. Se evalúan de la más alta a la más baja. */
interface ReglaDeCategoria {
  sexo: Sexo;
  categoria: string;
  cuando: (evaluado: Evaluado) => boolean;
}

const desdeLosDias = (umbral: number | null, dias: number) => umbral !== null && dias >= umbral;
const desdeLosMeses = (umbral: number | null, meses: number) => umbral !== null && meses >= umbral;

/** Reglas de bovinos y búfalos (`docs/modulos/diseno-ganaderia.md` §3.2): parto, edad y castración. */
const REGLAS_BOVINAS: readonly ReglaDeCategoria[] = [
  { sexo: 'hembra', categoria: 'vaca', cuando: ({ animal }) => animal.partos > 0 },
  {
    sexo: 'hembra',
    categoria: 'novilla',
    cuando: ({ meses, umbrales }) => desdeLosMeses(umbrales.mesesHembraDeReemplazo, meses),
  },
  {
    sexo: 'hembra',
    categoria: 'destete_hembra',
    cuando: ({ dias, umbrales }) => desdeLosDias(umbrales.diasDeDestete, dias),
  },
  { sexo: 'hembra', categoria: 'ternera', cuando: () => true },
  {
    sexo: 'macho',
    categoria: 'toro',
    cuando: ({ animal, meses, umbrales }) =>
      !animal.castrado && animal.proposito === 'reproductor' && desdeLosMeses(umbrales.mesesMachoReproductor, meses),
  },
  {
    sexo: 'macho',
    categoria: 'novillo',
    cuando: ({ animal, dias, umbrales }) => animal.castrado && desdeLosDias(umbrales.diasDeDestete, dias),
  },
  {
    sexo: 'macho',
    categoria: 'torete',
    cuando: ({ animal, meses, umbrales }) => !animal.castrado && desdeLosMeses(umbrales.mesesHembraDeReemplazo, meses),
  },
  {
    sexo: 'macho',
    categoria: 'destete_macho',
    cuando: ({ dias, umbrales }) => desdeLosDias(umbrales.diasDeDestete, dias),
  },
  { sexo: 'macho', categoria: 'ternero', cuando: () => true },
];

/**
 * Las reglas de cada especie. Las de las demás especies llegan con su paso (fase 2): mientras no tengan reglas, el
 * dominio no propone nada y la categoría se elige a mano.
 */
export const REGLAS_DE_CATEGORIA: Readonly<Partial<Record<Especie, readonly ReglaDeCategoria[]>>> = {
  bovino: REGLAS_BOVINAS,
  bubalino: REGLAS_BOVINAS,
};

/** Posición de la categoría en su lista (de la más joven a la más madura): una propuesta nunca baja de rango. */
function rangoDe({ especie, sexo }: Pick<DatosParaProponerCategoria, 'especie' | 'sexo'>, categoria: string): number {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  return (sexo === 'hembra' ? categorias?.hembras : categorias?.machos)?.indexOf(categoria) ?? -1;
}

/**
 * La categoría que el dominio propone para el animal hoy, o `null` si no hay nada que proponer: no tiene fecha de
 * nacimiento, su especie no tiene reglas o la actual ya es igual o más alta (la categoría nunca baja en silencio).
 * Propone; nunca cambia nada: el usuario confirma.
 */
export function proponerCategoria(animal: DatosParaProponerCategoria, umbrales: UmbralesDeCategoria): string | null {
  const reglas = REGLAS_DE_CATEGORIA[animal.especie];
  if (!reglas || animal.fechaDeNacimiento === null) return null;
  const evaluado: Evaluado = {
    animal,
    dias: diasEntre(animal.fechaDeNacimiento, animal.hoy),
    meses: mesesCumplidos(animal.fechaDeNacimiento, animal.hoy),
    umbrales,
  };
  const regla = reglas.find((candidata) => candidata.sexo === animal.sexo && candidata.cuando(evaluado));
  if (!regla || rangoDe(animal, regla.categoria) <= rangoDe(animal, animal.categoriaActual)) return null;
  return regla.categoria;
}

/**
 * La categoría con que arranca un animal al darlo de alta: la que propone el dominio. `null` si no se puede
 * proponer (sin fecha de nacimiento o sin reglas para su especie).
 */
export function categoriaDeAlta(
  animal: Omit<DatosParaProponerCategoria, 'categoriaActual' | 'partos'>,
  umbrales: UmbralesDeCategoria,
): string | null {
  const datos = { ...animal, categoriaActual: '', partos: 0 };
  return proponerCategoria(datos, umbrales);
}
