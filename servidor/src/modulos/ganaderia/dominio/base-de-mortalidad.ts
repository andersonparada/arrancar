import { signoDe, type MovimientoDeCabezas, type TipoDeMovimiento } from './cabezas-del-hato.js';

/**
 * La mortalidad es siempre muertes entre las cabezas que estaban o entraron, en porcentaje con dos decimales: la usan la
 * ficha del lote y el reporte. Nulo si no hubo cabezas. No pasa de 100 %: quien murió, estaba o entró.
 */
export const porcentajeDeMortalidad = (muertes: number, cabezas: number): number | null =>
  cabezas > 0 ? Math.round((muertes / cabezas) * 10000) / 100 : null;

/** Lo que mueve cabezas que el hato ya tenía: de categoría, de finca, de propiedad o de lote. */
const CAMBIOS: ReadonlySet<TipoDeMovimiento> = new Set([
  ...(['reclasificacion_entra', 'reclasificacion_sale', 'traslado_entra', 'traslado_sale'] as const),
  ...(['cambio_de_propiedad_entra', 'cambio_de_propiedad_sale'] as const),
]);

/** Los cambios que el mismo día salen y entran en el mismo corte (de un lote a otro, de una finca a otra): no son nuevas. */
function idasYVueltas(movimientos: readonly MovimientoDeCabezas[]): number {
  const porDia = new Map<string, { entran: number; salen: number }>();
  for (const movimiento of movimientos.filter((m) => CAMBIOS.has(m.tipo))) {
    const dia = porDia.get(movimiento.fecha) ?? { entran: 0, salen: 0 };
    dia[signoDe(movimiento.tipo) > 0 ? 'entran' : 'salen'] += movimiento.cabezas;
    porDia.set(movimiento.fecha, dia);
  }
  return [...porDia.values()].reduce((total, dia) => total + Math.min(dia.entran, dia.salen), 0);
}

/** Las cabezas de un corte que estaban al empezar el período más las que entraron en él. */
export function cabezasQueEstuvieron(alInicio: number, delCorte: readonly MovimientoDeCabezas[]): number {
  const entradas = delCorte.filter((m) => signoDe(m.tipo) > 0).reduce((total, m) => total + m.cabezas, 0);
  return alInicio + entradas - idasYVueltas(delCorte);
}
