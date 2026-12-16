import { createHash } from 'node:crypto';

/** El permiso que levanta la reserva del beneficiario de un embargo en Contabilidad (P-14). */
export const PERMISO_PARA_VER_EMBARGOS = 'planilla.embargos.ver';

/**
 * La referencia que Contabilidad muestra en lugar del beneficiario de un embargo: fija por orden y opaca (no se puede
 * volver al expediente ni al juzgado), para que el auxiliar se vea separado por orden y cuadre sin conocer a nadie.
 */
export function referenciaDeEmbargo(descuentoId: string): string {
  const huella = createHash('sha256').update(`embargo:${descuentoId}`).digest('hex');
  return `EMB-${huella.slice(0, 8).toUpperCase()}`;
}
