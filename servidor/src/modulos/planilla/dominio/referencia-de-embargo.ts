import { randomBytes } from 'node:crypto';

/** El permiso que levanta la reserva del beneficiario de un embargo en Contabilidad (P-14). */
export const PERMISO_PARA_VER_EMBARGOS = 'planilla.embargos.ver';

/**
 * La referencia de una orden nueva: lo que Contabilidad muestra en lugar del beneficiario de un embargo. Aleatoria y opaca
 * (no se puede volver al expediente ni al juzgado); queda guardada en `ordenes_de_embargo` y no cambia.
 */
export const nuevaReferenciaDeEmbargo = (): string => `EMB-${randomBytes(4).toString('hex').toUpperCase()}`;

/**
 * La referencia guardada de la orden, para el evento contable. Un embargo sin ella es un defecto del programa, no un dato
 * del usuario: no hay valor de respaldo (con uno, dos órdenes distintas compartirían renglón).
 */
export function exigirReferenciaDeEmbargo(referencia: string | null | undefined): string {
  if (!referencia) throw new Error('Un embargo siempre tiene la referencia guardada de su orden.');
  return referencia;
}
