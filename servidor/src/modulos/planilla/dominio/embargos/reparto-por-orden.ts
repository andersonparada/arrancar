/** Lo que de una orden entera queda frenado, repartido en sus líneas desde el período más reciente. */
import { desdeLoReciente } from './reparto-de-lo-retenido.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

interface LoDeCadaLinea {
  sinEntregar: (linea: LineaRetenida) => number;
  /** Lo sin entregar que ya está frenado por otra razón. */
  frenado: (linea: LineaRetenida) => number;
}

/**
 * Lo que falta frenar para que no se entregue más que el total ordenado: el exceso menos lo que ya está frenado por la
 * cuota, el límite u otra razón, desde el período más reciente.
 */
export function sobreElTotalPorLinea(
  persona: RetencionesDeUnaPersona,
  { sinEntregar, frenado }: LoDeCadaLinea,
): Map<string, number> {
  const resultado = new Map<string, number>();
  const libre = (linea: LineaRetenida) => Math.max(0, sinEntregar(linea) - frenado(linea));
  for (const { descuentoId, sobreElTotal } of persona.ordenes.values()) {
    const suyas = persona.lineas.filter((linea) => linea.descuentoId === descuentoId);
    const yaFrenado = suyas.reduce((suma, linea) => suma + Math.min(frenado(linea), sinEntregar(linea)), 0);
    const falta = Math.max(0, (sobreElTotal ?? 0) - yaFrenado);
    for (const [lineaId, monto] of desdeLoReciente(suyas, falta, libre)) resultado.set(lineaId, monto);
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
