import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';
import { pesoTipicoKg } from './pesos-tipicos.js';

/** Animales de una misma especie y categoría; `pesoKg` es el del último pesaje, si lo hay. */
export interface GrupoDeAnimales {
  especie: Especie;
  categoria: string;
  cabezas: number;
  pesoKg?: number | null;
}

export interface EntradaDeCarga {
  grupos: readonly GrupoDeAnimales[];
  /** Kilos de una unidad animal (UA); configuración de la empresa. */
  kgPorUnidadAnimal: number;
}

export interface Carga {
  cabezas: number;
  unidadesAnimal: number;
}

const M2_POR_HECTAREA = 10000;

const aDosDecimales = (valor: number): number => Math.round(valor * 100) / 100;

/** Las especies que no pastorean (aves, cerdos) no cargan el potrero. */
const cargaElPotrero = (especie: Especie): boolean => CATALOGO_DE_ESPECIES[especie].pastorea;

function unidadesDelGrupo(grupo: GrupoDeAnimales, kgPorUnidadAnimal: number): number {
  const peso = grupo.pesoKg ?? pesoTipicoKg(grupo.especie, grupo.categoria);
  return peso === null ? 0 : (grupo.cabezas * peso) / kgPorUnidadAnimal;
}

/**
 * Cabezas y unidades animal de los animales que pastorean: Σ (peso del último pesaje, o el típico de su categoría) ÷
 * kilos por UA (`docs/modulos/diseno-ganaderia.md` §3.5).
 */
export function unidadesAnimal({ grupos, kgPorUnidadAnimal }: EntradaDeCarga): Carga {
  const quePastorean = grupos.filter((grupo) => cargaElPotrero(grupo.especie));
  const cabezas = quePastorean.reduce((suma, grupo) => suma + grupo.cabezas, 0);
  const unidades = quePastorean.reduce((suma, grupo) => suma + unidadesDelGrupo(grupo, kgPorUnidadAnimal), 0);
  return { cabezas, unidadesAnimal: aDosDecimales(unidades) };
}

/** UA por hectárea de superficie útil; nula si la parcela no tiene superficie útil medida. */
export function cargaPorHectarea(unidades: number, superficieUtilM2: string | null): number | null {
  const metros = superficieUtilM2 === null ? 0 : Number(superficieUtilM2);
  if (!(metros > 0)) return null;
  return aDosDecimales(unidades / (metros / M2_POR_HECTAREA));
}
