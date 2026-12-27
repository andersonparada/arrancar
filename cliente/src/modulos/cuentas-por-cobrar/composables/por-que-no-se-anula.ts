import type { Movimiento } from '../servicios/tipos-de-caja';

/** Lo que la tarjeta de un movimiento dice en lugar de «Anular»; nulo si sí se anula desde Caja. */
export function porQueNoSeAnula({ tipo }: Pick<Movimiento, 'tipo'>): string | null {
  if (tipo === 'abono_de_cartera') return 'Tiene recibo entregado al cliente: no se anula desde Caja.';
  if (tipo === 'devolucion')
    return 'Nació al anular una venta o un recibo, o al devolver mercadería: no se anula desde Caja.';
  return null;
}
