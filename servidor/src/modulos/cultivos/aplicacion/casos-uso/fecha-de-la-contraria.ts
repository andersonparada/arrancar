import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FechasAbiertas } from '../puertos/asignaciones.js';

/**
 * La fecha de la fila contraria del costo al anular lo que movió la bodega (cosecha, aplicación). El kardex quita el
 * documento desde su fecha, así que el costo y la contabilidad se revierten ese mismo día; cuándo se anuló queda en el
 * documento y en la auditoría. Con el mes cerrado Inventarios rechaza antes y aquí no se llega: el primer día abierto
 * es solo una defensa, porque si se alcanzara el kardex ya habría cambiado en un mes cerrado.
 */
export async function fechaDeLaContraria(
  fechas: FechasAbiertas,
  operador: Operador,
  delDocumento: string,
): Promise<string> {
  return (await fechas.primerDiaAbierto(operador, delDocumento)) ?? delDocumento;
}
