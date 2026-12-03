import { proporcion } from './escalas.js';
import type { MovimientoDeCosto } from './tipos.js';

/**
 * Lo que costó cada salida en el recorrido en curso. La entrada de una devolución de venta vale la parte de esa cifra
 * (A-15, CV-7): así, una compra con fecha anterior que cambia el costo de la venta cambia también el de su devolución.
 * Se comparte entre los tramos de método, porque la devolución puede caer en un tramo distinto al de su salida.
 */
export class CostosDeSalidas {
  private readonly salidas = new Map<string, { costo: bigint; cantidad: bigint }>();

  /** Anota lo que costó el movimiento si es una salida. */
  anotar(m: MovimientoDeCosto, costo: bigint): void {
    if (m.tipo === 'salida') this.salidas.set(m.id, { costo, cantidad: m.cantidad });
  }

  /**
   * El valor con que entra el movimiento: el guardado, salvo en la devolución de una venta que el recorrido ya costeó,
   * que toma su parte del costo recalculado de la salida.
   */
  valorDe(m: MovimientoDeCosto): bigint {
    const salida = m.devolucionDeVenta ? this.salidas.get(m.devolucionDeVenta.salidaId) : undefined;
    if (!salida) return m.valor;
    return m.cantidad === salida.cantidad ? salida.costo : proporcion(salida.costo, m.cantidad, salida.cantidad);
  }
}
