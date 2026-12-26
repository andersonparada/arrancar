/** A qué órdenes favorece una resolución frente a una que no favorece (PL-EMB-2). */
import type { DatosDeResolucion } from './resolucion.js';

interface ResolucionConOrdenes extends Pick<DatosDeResolucion, 'tipo' | 'destinoDeLoRetenido'> {
  descuentoId: string;
  anulada: boolean;
  favoreceAEsta: boolean | null;
  otrasOrdenes: readonly { descuentoId: string; favorecida: boolean }[];
}

/** Las favorecidas, si la resolución sigue, deja entregar lo retenido, nombra a la que pierde y no la favorece. */
export function destinosDeLaResolucion(resolucion: ResolucionConOrdenes, origenId: string): string[] {
  const { anulada, tipo, destinoDeLoRetenido, favoreceAEsta, otrasOrdenes } = resolucion;
  const noEntrega = destinoDeLoRetenido === 'devolver_al_trabajador' || destinoDeLoRetenido === 'no_lo_dice';
  if (anulada || tipo === 'no_pagar' || noEntrega || otrasOrdenes.length === 0) return [];
  const ordenes = [{ descuentoId: resolucion.descuentoId, favorecida: favoreceAEsta === true }, ...otrasOrdenes];
  if (ordenes.find(({ descuentoId }) => descuentoId === origenId)?.favorecida !== false) return [];
  return ordenes.filter(({ favorecida }) => favorecida).map(({ descuentoId }) => descuentoId);
}
