import type { TipoDeProvision } from './movimiento-de-provision.js';

/** Las dos provisiones que se pagan una vez al año y tienen un período de cómputo propio. */
export type TipoAnual = Extract<TipoDeProvision, 'aguinaldo' | 'bono_14'>;

export const TIPOS_ANUALES: readonly TipoAnual[] = ['aguinaldo', 'bono_14'];

export const esAnual = (tipo: TipoDeProvision): tipo is TipoAnual =>
  (TIPOS_ANUALES as readonly string[]).includes(tipo);

/**
 * El último día del período de cómputo. El Bono 14 cierra el 30-06 (Decreto 42-92, art. 2); el aguinaldo, el 30-11 por
 * práctica: el Decreto 76-78 no fija las fechas del período.
 */
const CIERRE_DEL_PERIODO: Readonly<Record<TipoAnual, string>> = { aguinaldo: '11-30', bono_14: '06-30' };

/**
 * El último día del período de cómputo **ya cerrado** a una fecha: el del año de la fecha si ya llegó (el mismo día del
 * cierre ya forma parte del período que cierra), y si no el del año anterior. Lo
 * devengado después de ese día es del período nuevo y el pago de este no lo toca.
 */
export function cierreDelPeriodoCerrado(tipo: TipoAnual, fecha: string): string {
  const anio = Number(fecha.slice(0, 4));
  const delAnio = `${anio}-${CIERRE_DEL_PERIODO[tipo]}`;
  return fecha >= delAnio ? delAnio : `${anio - 1}-${CIERRE_DEL_PERIODO[tipo]}`;
}
