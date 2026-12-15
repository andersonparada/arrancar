import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { diasEntre } from './ganancia-diaria.js';

/** El filtro de un reporte no tiene sentido (fechas al revés, rango demasiado largo). */
export class ReporteInvalido extends DatoInvalido {
  readonly codigo = 'reporte_invalido';
}

/** Lo más que abarca un reporte por período: con más, se pide en partes (el movimiento recorre toda la historia). */
export const MAXIMO_DE_DIAS_DE_UN_REPORTE = 366;

/**
 * La lista completa de lo que el reporte lee. Los reportes piden `tope + 1` filas: si llegan más, el período no cabe y se
 * rechaza, en vez de entregar una lista cortada con cifras que parecen completas.
 * @throws ReporteInvalido si hay más de `tope` filas.
 */
export function exigirListaCompleta<T>(lista: readonly T[], tope: number, que: string): readonly T[] {
  if (lista.length > tope)
    throw new ReporteInvalido(`El período tiene más de ${tope} ${que}: pida un período más corto o una sola finca.`);
  return lista;
}

/**
 * @throws ReporteInvalido si `desde` es posterior a `hasta` o el rango pasa de un año.
 */
export function exigirPeriodo(desde: string, hasta: string): void {
  if (desde > hasta) throw new ReporteInvalido('La fecha inicial no puede ser posterior a la final.');
  if (diasEntre(desde, hasta) >= MAXIMO_DE_DIAS_DE_UN_REPORTE)
    throw new ReporteInvalido('El reporte abarca hasta un año: pida el período en partes.');
}
