/** Lo que de una orden entera queda frenado, repartido en sus líneas desde el período más reciente. */
import { desdeLoReciente } from './reparto-de-lo-retenido.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

/** Lo tomado sobre el total ordenado queda frenado desde el período más reciente. */
export function sobreElTotalPorLinea(
  persona: RetencionesDeUnaPersona,
  sinEntregar: (linea: LineaRetenida) => number,
): Map<string, number> {
  const resultado = new Map<string, number>();
  for (const { descuentoId, sobreElTotal } of persona.ordenes.values()) {
    const suyas = persona.lineas.filter((linea) => linea.descuentoId === descuentoId);
    const reparto = desdeLoReciente(suyas, Math.max(0, sobreElTotal ?? 0), sinEntregar);
    for (const [lineaId, monto] of reparto) resultado.set(lineaId, monto);
  }
  return resultado;
}

export function detenidoPorLinea(
  persona: RetencionesDeUnaPersona,
  sinEntregar: (linea: LineaRetenida) => number,
): Map<string, number> {
  const resultado = new Map<string, number>();
  for (const orden of persona.ordenes.values()) {
    const suyas = persona.lineas.filter(({ descuentoId }) => descuentoId === orden.descuentoId);
    const total = orden.detieneTodo ? Number.POSITIVE_INFINITY : orden.detenido;
    for (const [lineaId, monto] of desdeLoReciente(suyas, total, sinEntregar)) resultado.set(lineaId, monto);
  }
  return resultado;
}
