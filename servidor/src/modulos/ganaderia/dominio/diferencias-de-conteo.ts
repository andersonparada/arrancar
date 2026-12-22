import type { AlcanceDeConteo } from './conteo.js';
import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Una línea de conteo: las cabezas que se contaron de un corte (finca, potrero o «Sin potrero», especie, categoría y propiedad). */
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

const claveDelCorte = (corte: Omit<FilaDeCabezas, 'cabezas'>): string =>
  [corte.parcelaId, corte.especie, corte.loteId, corte.categoria, corte.propiedad].join('|');

/**
 * Los cortes del hato que entran en el conteo, sumados: por finca, toda la finca sin separar potreros; por potrero, los
 * potreros contados y «Sin potrero», que entra aunque nadie lo haya contado.
 */
function cortesDelConteo(
  lineas: readonly LineaDeConteo[],
  hato: readonly FilaDeCabezas[],
  alcance: AlcanceDeConteo,
): Map<string, FilaDeCabezas> {
  const potreros = new Set([null, ...lineas.map((linea) => linea.parcelaId)]);
  const porFinca = alcance === 'finca';
  const sumados = new Map<string, FilaDeCabezas>();
  for (const fila of hato.filter((f) => porFinca || potreros.has(f.parcelaId))) {
    const corte = porFinca ? { ...fila, parcelaId: null } : fila;
    const clave = claveDelCorte(corte);
    sumados.set(clave, { ...corte, cabezas: (sumados.get(clave)?.cabezas ?? 0) + fila.cabezas });
  }
  return sumados;
}

/**
 * Las líneas con la foto del sistema: las cabezas que el hato tenía en el mismo corte. Los cortes que el hato tenía y
 * nadie contó entran como líneas con 0 contadas: el conteo cerrado muestra todo el hato de su alcance, no solo lo que se
 * contó, y así su diferencia total cuadra con el sistema.
 */
export function conLaFotoDelSistema(
  lineas: readonly LineaDeConteo[],
  hato: readonly FilaDeCabezas[],
  alcance: AlcanceDeConteo,
): LineaDeConteo[] {
  const cortes = cortesDelConteo(lineas, hato, alcance);
  const contadas = lineas.map((linea) => ({
    ...linea,
    cabezasEnSistema: cortes.get(claveDelCorte(linea))?.cabezas ?? 0,
  }));
  const yaContados = new Set(lineas.map(claveDelCorte));
  const sinContar = [...cortes.entries()]
    .filter(([clave]) => !yaContados.has(clave))
    .map(([, { cabezas, ...corte }]): LineaDeConteo => ({ ...corte, cabezasContadas: 0, cabezasEnSistema: cabezas }));
  return [...contadas, ...sinContar];
}
