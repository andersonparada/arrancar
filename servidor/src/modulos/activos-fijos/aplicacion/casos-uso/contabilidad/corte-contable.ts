import { sumarMeses } from '../../../dominio/depreciacion/meses.js';
import type { CorteDeReporte } from '../../puertos/consultas-de-reportes.js';

/** El día 1 del mes de la fecha, como `aaaa-mm-01`. */
export const primerDiaDelMes = (fecha: string) => `${fecha.slice(0, 7)}-01`;

/** La fecha que queda `dias` después (o antes, si son negativos). */
export function sumarDias(fecha: string, dias: number): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

/** El último día del mes `aaaa-mm-01`. */
export const ultimoDiaDelMes = (periodo: string) => sumarDias(sumarMeses(periodo, 1), -1);

/**
 * El corte con que se compara contra el mayor (cuadratura y apertura): la depreciación de un mes cuenta desde su último
 * día, que es la fecha de su partida. A mitad de mes llega hasta el mes anterior.
 */
export function corteContable(fecha: string): CorteDeReporte {
  return {
    periodo: primerDiaDelMes(fecha),
    ultimoDia: fecha,
    cuotasHasta: sumarMeses(primerDiaDelMes(sumarDias(fecha, 1)), -1),
  };
}
