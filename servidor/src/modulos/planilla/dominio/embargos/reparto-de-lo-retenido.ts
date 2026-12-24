/** Cómo se reparte entre las líneas una cifra que no dice a cuál corresponde (`docs/modulos/diseno-planilla.md` §43.16). */
import type { LineaRetenida } from './retencion.js';

const porAntiguedad = (a: LineaRetenida, b: LineaRetenida): number =>
  a.fechaDeDevengo.localeCompare(b.fechaDeDevengo) || a.lineaId.localeCompare(b.lineaId);

/** Primero el período más reciente: así el resultado no cambia según lo que se pague antes. */
export const porLoMasReciente = (a: LineaRetenida, b: LineaRetenida): number =>
  b.periodoHasta.localeCompare(a.periodoHasta) || porAntiguedad(b, a);

/**
 * Lo devuelto al trabajador de cada descuento, restado de sus líneas de la más antigua a la más nueva, sobre lo no
 * pagado; en los embargos, solo en las que ninguna otra orden alcanza y que no son posteriores al cese (A7).
 */
export function devueltoPorLinea(
  lineas: readonly LineaRetenida[],
  devuelto: ReadonlyMap<string, number>,
): Map<string, number> {
  const resta = new Map(devuelto);
  const resultado = new Map<string, number>();
  for (const linea of [...lineas].sort(porAntiguedad)) {
    const queda = resta.get(linea.descuentoId) ?? 0;
    if (queda <= 0 || linea.huboOtro || linea.trasElCese) continue;
    const toma = Math.min(queda, Math.max(0, linea.monto - linea.pagadoLibre - linea.pagadoLiberado));
    resta.set(linea.descuentoId, queda - toma);
    resultado.set(linea.lineaId, toma);
  }
  return resultado;
}

/** Reparte `total` desde lo más reciente, sin pasar en cada línea de su tope. */
export function desdeLoReciente(
  lineas: readonly LineaRetenida[],
  total: number,
  tope: (linea: LineaRetenida) => number,
): Map<string, number> {
  const resultado = new Map<string, number>();
  let queda = total;
  for (const linea of [...lineas].sort(porLoMasReciente)) {
    const toma = Math.min(queda, Math.max(0, tope(linea)));
    resultado.set(linea.lineaId, toma);
    queda -= toma;
  }
  return resultado;
}
