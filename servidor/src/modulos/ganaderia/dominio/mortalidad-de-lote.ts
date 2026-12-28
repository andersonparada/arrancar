import { porcentajeDeMortalidad } from './base-de-mortalidad.js';
import { esEntrada, type PropiedadesDeMovimiento } from './movimiento-de-lote.js';

export interface MortalidadDeLote {
  /** Las cabezas que entraron al lote, sin los pasos entre sus propias categorías. */
  entradas: number;
  muertes: number;
  /** Muertes sobre las cabezas que entraron (`porcentajeDeMortalidad`); nulo si no ha entrado nada. */
  porcentaje: number | null;
}

/**
 * La mortalidad de los lechones mientras maman: solo las filas de la categoría `lechon`; nula si el lote no ha tenido.
 */
export function mortalidadDeLactancia(
  libro: readonly PropiedadesDeMovimiento[],
  muertesPorBaja: number,
): MortalidadDeLote | null {
  const lechones = libro.filter((m) => m.categoria === 'lechon');
  const mortalidad = mortalidadDelLote(lechones, muertesPorBaja);
  return mortalidad.entradas === 0 ? null : mortalidad;
}

/** La entrada que solo cambia de categoría dentro del lote: su salida está en el mismo libro. */
function esCambioInterno(m: PropiedadesDeMovimiento, libro: readonly PropiedadesDeMovimiento[]): boolean {
  if (m.tipo !== 'paso_entrada' && m.tipo !== 'traslado_entrada') return false;
  return libro.some((otro) => otro.parId === m.parId && otro.id.valor !== m.id.valor);
}

/**
 * La mortalidad acumulada de un lote según su libro vigente. Cuenta las muertes y los descartes anotados en el día y las
 * bajas por muerte (`muertesPorBaja`); las demás salidas no son muertes.
 */
export function mortalidadDelLote(libro: readonly PropiedadesDeMovimiento[], muertesPorBaja: number): MortalidadDeLote {
  const suma = (filas: readonly PropiedadesDeMovimiento[]) => filas.reduce((total, m) => total + m.cabezas, 0);
  const entradas = suma(libro.filter((m) => esEntrada(m.tipo) && !esCambioInterno(m, libro)));
  const muertes = muertesPorBaja + suma(libro.filter((m) => m.tipo === 'muerte' || m.tipo === 'descarte'));
  return { entradas, muertes, porcentaje: porcentajeDeMortalidad(muertes, entradas) };
}
