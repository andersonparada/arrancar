import type { Venta } from '../servicios/ventas.api';

/**
 * Si anular esta venta pide a quien autoriza el permiso de lo del pasado. En el servidor solo cuenta una venta de la caja
 * directa (sin turno) de un día anterior: la de un turno abierto, aunque sea de ayer, se anula con el permiso común, y la
 * de un turno cerrado no se anula aquí. El servidor vuelve a decidirlo; esto solo lo avisa para escoger bien al autorizador.
 */
export function esDelPasado(venta: Pick<Venta, 'turnoId' | 'fecha'>, hoy: string): boolean {
  return venta.turnoId === null && venta.fecha < hoy;
}

/** Hoy según el reloj de este equipo (`AAAA-MM-DD`). */
export const hoyLocal = (): string => new Date().toLocaleDateString('en-CA');
