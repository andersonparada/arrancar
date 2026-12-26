/** Lo que cambia en la ventana de un embargo al decir que continúa a otra orden. */
import type { OrdenContinuable } from '../../servicios/embargos.tipos';

export const TEXTO_DE_CONTINUACION =
  'Esta orden continúa a otra: conserva su fecha y cuenta lo que ya se retuvo. Escriba la cifra nueva completa.';
export const ANTERIOR_VIGENTE = 'Primero termine la orden anterior con la resolución que la cambió.';

export const preguntaDeContinuacion = (continuables: readonly OrdenContinuable[]): string =>
  continuables.length === 1
    ? `¿Continúa a la orden ${continuables[0]!.expediente ?? ''}?`
    : '¿Continúa a una de estas órdenes?';

export const opcionesDeContinuacion = (continuables: readonly OrdenContinuable[]) => [
  { valor: null, texto: 'No, es una orden nueva' },
  ...continuables.map((orden) => ({ valor: orden.descuentoId, texto: `Sí, a la orden ${orden.expediente ?? ''}` })),
];

/** Los campos que la elección fija: la fecha de la primera y hasta cuándo puede fecharse el oficio. */
export function camposDeLaContinuacion(elegida: OrdenContinuable | undefined) {
  if (!elegida?.puedeContinuarse) return { fechaDeNotificacion: '', oficioHasta: '' };
  return {
    fechaDeNotificacion: elegida.fechaDeNotificacion ?? '',
    oficioHasta: elegida.resolucionRecibidaEl ?? '',
  };
}
