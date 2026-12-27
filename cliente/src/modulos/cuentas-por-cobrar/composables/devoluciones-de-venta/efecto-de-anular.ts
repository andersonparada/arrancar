import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';

/** Lo que va a pasar al anular una devolución, en una sola frase bien puntuada. */
export function efectoDeAnularLaDevolucion({
  total,
  entregado,
}: Pick<DevolucionDeVenta, 'total' | 'entregado'>): string {
  const dinero = Number(entregado) > 0 ? ` y el dinero entregado (${formatearMonto(entregado)}) vuelve a entrar` : '';
  return `Se anulará la devolución por ${formatearMonto(total)}: la mercadería vuelve a contar como vendida${dinero}. No se puede deshacer y necesita autorización.`;
}
