import { mesesEntre, periodoDe } from '../depreciacion/meses.js';

/** Cuántos meses de calendario van de la fecha en que el bien entró a la bodega a hoy (nunca negativo). */
export function mesesEnBodega(desde: string, hoy: string): number {
  return Math.max(0, mesesEntre(periodoDe(desde), periodoDe(hoy)));
}

/** El bien lleva más meses en bodega que los del aviso (NIIF sección 27): el reporte lo resalta. */
export const pasaDelAviso = (meses: number, mesesDeAviso: number): boolean => meses > mesesDeAviso;
