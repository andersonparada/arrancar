import type { AvanceDeOrden, LineaDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import { deDiezmilesimas } from '../../dominio/cantidades.js';
import { pendienteDe } from '../../dominio/lo-recibido.js';
import { mapeadorDeLinea } from './linea.mapeador.js';
import type { lineasDeOrdenes } from './lineas.tablas.js';

export interface LineaLeida {
  linea: typeof lineasDeOrdenes.$inferSelect;
  unidadNombre: string | null;
}

/** La línea con lo que ha llegado de ella y lo que todavía se espera. */
export function lineaConRecibido({ linea, unidadNombre }: LineaLeida, recibido: bigint): LineaDeOrdenDto {
  const recibida = deDiezmilesimas(recibido);
  const dto = mapeadorDeLinea.aDto(linea, unidadNombre);
  return { ...dto, recibida, pendiente: deDiezmilesimas(pendienteDe({ ...linea, recibida })) };
}

/** «25 de 40 Quintal» solo se dice de una orden de una sola cosa. */
function deLaUnica(lineas: LineaDeOrdenDto[]): Pick<AvanceDeOrden, 'recibida' | 'pedida' | 'unidadNombre'> {
  if (lineas.length !== 1) return { recibida: null, pedida: null, unidadNombre: null };
  const { recibida, cantidad, unidadNombre } = lineas[0]!;
  return { recibida, pedida: cantidad, unidadNombre };
}

/** Nulo mientras no haya llegado nada. Una línea cuenta como completa cuando ya no se espera nada de ella. */
export function avanceDe(lineas: LineaDeOrdenDto[]): AvanceDeOrden | null {
  if (!lineas.some((linea) => Number(linea.recibida) > 0)) return null;
  const completas = lineas.filter((linea) => Number(linea.pendiente) === 0).length;
  return { lineas: lineas.length, completas, ...deLaUnica(lineas) };
}
