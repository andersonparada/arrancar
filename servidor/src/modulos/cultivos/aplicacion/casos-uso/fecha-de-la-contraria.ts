import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FechasAbiertas } from '../puertos/asignaciones.js';

/**
 * La fecha de la fila contraria del costo al anular lo que movió la bodega (cosecha, aplicación). El kardex quita el
 * documento desde su fecha, así que con su mes abierto el costo y la contabilidad se revierten ese mismo día; con el mes
 * cerrado, hoy. Cuándo se anuló queda en el documento y en la auditoría.
 */
export async function fechaDeLaContraria(
  fechas: FechasAbiertas,
  operador: Operador,
  { delDocumento, hoy }: { delDocumento: string; hoy: string },
): Promise<string> {
  return (await fechas.primerDiaAbierto(operador, delDocumento)) === null ? delDocumento : hoy;
}
