import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import { numeroDeCantidad } from '../aplicaciones/calculos-de-aplicacion';
import { decimalesDe } from '../superficie/edicion-de-superficie';
import {
  ABREVIATURAS_DE_UNIDAD,
  convertirParaMostrar,
  type AjustesDeSuperficie,
} from '../superficie/unidades-de-superficie';

/** Lo que se escribió: el total del ciclo y la unidad base del artículo. */
export interface TotalEscrito {
  cantidad: string;
  unidad: string;
}

/** La suma de las áreas sembradas del ciclo, en m² con dos decimales. */
export const areaSembradaTotal = (areasM2: string[]): string =>
  areasM2.reduce((suma, area) => suma + (Number(area) || 0), 0).toFixed(2);

/**
 * «≈ X {unidad} por {mz} en N {mz} sembradas»: el total del ciclo repartido en el área sembrada, en la unidad de
 * superficie de la empresa. Solo para mostrar: lo que se guarda es el total. `null` si falta la cantidad o el área.
 */
export function equivalenciaPorSuperficie(
  total: TotalEscrito,
  areaSembradaM2: string,
  ajustes: AjustesDeSuperficie,
): string | null {
  const cantidad = numeroDeCantidad(total.cantidad);
  const area = convertirParaMostrar(areaSembradaM2, ajustes.unidadParaMostrar, ajustes);
  const superficie = area ? Number(area.cifra) : 0;
  if (cantidad === null || !area || superficie <= 0) return null;
  const abreviatura = ABREVIATURAS_DE_UNIDAD[area.unidad];
  const sembrada = formatearCantidad(superficie, abreviatura, decimalesDe(area.unidad));
  return `≈ ${formatearCantidad(cantidad / superficie, total.unidad, 2)} por ${abreviatura} en ${sembrada} sembradas`;
}
