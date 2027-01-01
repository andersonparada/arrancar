import { CATEGORIAS_POR_ESPECIE } from './categorias.js';
import type { Proposito, Sexo } from './datos-del-animal.js';
import { diasEntre, mesesCumplidos } from './edad.js';
import type { Especie } from './especies.js';
import { REGLAS_DE_CATEGORIA } from './reglas-de-categoria.js';

/** Los umbrales de cada especie (del catálogo o de la configuración); `null` si la especie no los usa. */
export interface UmbralesDeCategoria {
  diasDeDestete: number | null;
  mesesHembraDeReemplazo: number | null;
  mesesMachoReproductor: number | null;
  mesesDeAdulto: number | null;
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
export interface Evaluado {
  animal: DatosParaProponerCategoria;
  dias: number;
  meses: number;
  umbrales: UmbralesDeCategoria;
}

/** Una regla: si se cumple, el animal de ese sexo pasa a esa categoría. Se evalúan de la más alta a la más baja. */
export interface ReglaDeCategoria {
  sexo: Sexo;
  categoria: string;
  cuando: (evaluado: Evaluado) => boolean;
}

/** Posición de la categoría en su lista (de la más joven a la más madura): una propuesta nunca baja de rango. */
function rangoDe({ especie, sexo }: Pick<DatosParaProponerCategoria, 'especie' | 'sexo'>, categoria: string): number {
  const categorias = CATEGORIAS_POR_ESPECIE[especie];
  return (sexo === 'hembra' ? categorias?.hembras : categorias?.machos)?.indexOf(categoria) ?? -1;
}

/**
 * Lo que se evalúa en las reglas; `null` si no hay con qué. Sin fecha de nacimiento (como entran los animales del
 * inventario inicial) solo basta el parto: la hembra que ya parió es adulta, sin importar la edad.
 */
function evaluadoDe(animal: DatosParaProponerCategoria, umbrales: UmbralesDeCategoria): Evaluado | null {
  const { fechaDeNacimiento, hoy, sexo, partos } = animal;
  if (fechaDeNacimiento === null)
    return sexo === 'hembra' && partos > 0 ? { animal, dias: 0, meses: 0, umbrales } : null;
  return { animal, dias: diasEntre(fechaDeNacimiento, hoy), meses: mesesCumplidos(fechaDeNacimiento, hoy), umbrales };
}

/**
 * La categoría que el dominio propone para el animal hoy, o `null` si no hay nada que proponer: no tiene fecha de
 * nacimiento ni partos, su especie no tiene reglas o la actual ya es igual o más alta (la categoría nunca baja en
 * silencio). Propone; nunca cambia nada: el usuario confirma.
 */
export function proponerCategoria(animal: DatosParaProponerCategoria, umbrales: UmbralesDeCategoria): string | null {
  const reglas = REGLAS_DE_CATEGORIA[animal.especie];
  const evaluado = evaluadoDe(animal, umbrales);
  if (!reglas || !evaluado) return null;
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
