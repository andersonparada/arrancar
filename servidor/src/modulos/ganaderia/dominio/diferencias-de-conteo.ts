import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Una línea de conteo: las cabezas que se contaron de un corte (finca o potrero, especie, categoría y propiedad). */
export interface LineaDeConteo {
  parcelaId: string | null;
  especie: Especie;
  /** Siempre nulo en la primera fase (los lotes con cabezas sin identificar llegan con la segunda, §22.4). */
  loteId: string | null;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
  /** La foto del sistema, fijada al cerrar el conteo; nula mientras está abierto. */
  cabezasEnSistema: number | null;
}

/** Cabezas que el hato tenía en un corte; es lo que lee la foto del sistema (puerto `CabezasDelHato`). */
export interface FilaDeCabezas {
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  parcelaId: string | null;
  loteId: string | null;
  cabezas: number;
}

export type ClaseDeDiferencia = 'cuadra' | 'faltante' | 'sobrante';

/** Contadas menos las del sistema: negativa es un faltante y positiva, un sobrante. */
export const diferenciaDe = (contadas: number, enSistema: number): number => contadas - enSistema;

export function claseDeDiferencia(diferencia: number): ClaseDeDiferencia {
  if (diferencia === 0) return 'cuadra';
  return diferencia < 0 ? 'faltante' : 'sobrante';
}

const mismoCorte = (linea: LineaDeConteo, fila: FilaDeCabezas): boolean =>
  linea.especie === fila.especie &&
  linea.categoria === fila.categoria &&
  linea.propiedad === fila.propiedad &&
  (linea.parcelaId === null || linea.parcelaId === fila.parcelaId) &&
  linea.loteId === fila.loteId;

/**
 * Las líneas con la foto del sistema: las cabezas que el hato tenía en el mismo corte. Una línea sin potrero cuenta la
 * finca entera (el conteo es todo por finca o todo por potrero, así que nunca se mezclan).
 */
export function conLaFotoDelSistema(lineas: readonly LineaDeConteo[], hato: readonly FilaDeCabezas[]): LineaDeConteo[] {
  return lineas.map((linea) => ({
    ...linea,
    cabezasEnSistema: hato.filter((fila) => mismoCorte(linea, fila)).reduce((suma, fila) => suma + fila.cabezas, 0),
  }));
}
