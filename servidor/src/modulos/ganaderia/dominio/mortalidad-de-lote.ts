import { esEntrada, type PropiedadesDeMovimiento } from './movimiento-de-lote.js';

export interface MortalidadDeLote {
  /** Las cabezas que entraron al lote, sin los pasos entre sus propias categorías. */
  entradas: number;
  muertes: number;
  /** Muertes sobre entradas, con dos decimales; nulo si no ha entrado nada. */
  porcentaje: number | null;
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
  const porcentaje = entradas > 0 ? Math.round((muertes / entradas) * 10000) / 100 : null;
  return { entradas, muertes, porcentaje };
}
