/** Qué decir cuando el lote no tiene lo que se le pide: cuál es, cuánto tiene y cómo seguir. */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { LoteDelMostrador } from '../servicios/mostrador.api';
import type { ReglasDeLotes } from './lotes-de-la-linea';

/** La cosecha solo se menciona con Cultivos activo (MOD-VIS). */
export function avisoDelLoteCorto(
  lote: LoteDelMostrador,
  { cantidad, unidad }: { cantidad: string; unidad: string },
  { sinExistencia, conCultivos }: ReglasDeLotes,
): string {
  const tiene = `El lote ${lote.codigo} tiene ${formatearCantidadDeInventario(lote.disponible, unidad)}.`;
  if (sinExistencia === 'bloquear') {
    const salida = conCultivos
      ? 'Baje la cantidad, elija otro lote o, si falta anotar la cosecha, regístrela primero.'
      : 'Baje la cantidad o elija otro lote.';
    return `${tiene} ${salida}`;
  }
  const pedido = formatearCantidadDeInventario(cantidad, unidad);
  const hasta = conCultivos ? 'registre la cosecha o corrija el lote' : 'corrija el lote o la existencia';
  return `${tiene} Puede sacar ${pedido} de este lote: la venta quedará por descargar hasta que ${hasta}.`;
}
