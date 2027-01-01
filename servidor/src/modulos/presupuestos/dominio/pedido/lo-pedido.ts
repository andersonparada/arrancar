/** Lo que se sabe de lo pedido y lo recibido sin factura, y las cuentas comunes a los dos reportes. */
import type {
  EntregaSinFactura,
  PedidoDeCompras,
  RecibidoSinFactura,
} from '../../../core/contratos/presupuestos-pedido.contratos.js';

export interface LoPedido {
  pedido: PedidoDeCompras;
  recibido: RecibidoSinFactura;
  /** Días de crédito de cada proveedor; lo que falte usa el de fábrica. */
  plazos: Record<string, number | null>;
}

export type AvisoDeLoPedido = 'pedido_sin_precio' | 'entregas_sin_precio' | 'posible_repetido';

export const mesDe = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/** Lo atrasado cuenta en el mes en curso (§9, regla 7). */
export const mesEsperado = (fecha: string, mesActual: string): string =>
  mesDe(fecha) > mesActual ? mesDe(fecha) : mesActual;

export interface EntregaPorContar extends EntregaSinFactura {
  /** El de su línea de orden; si no vino de una, el de su artículo. */
  conceptoDelPedido: string;
  /** Lo que queda sin contar por la factura ya ligada a su orden. */
  parte: number;
}

/**
 * Las entregas sin factura. Lo que ya cobra una factura ligada a su orden, y falta ligar en bodega, no se cuenta dos
 * veces: ya está en lo facturado.
 */
export function entregasPorContar({ pedido, recibido }: LoPedido): EntregaPorContar[] {
  const lineas = new Map(pedido.lineas.map((linea) => [linea.lineaId, linea]));
  return recibido.entregas.map((entrega) => {
    const linea = lineas.get(entrega.lineaDeOrigenId ?? '');
    return {
      ...entrega,
      conceptoDelPedido: pedido.conceptoDeLinea[entrega.lineaDeOrigenId ?? ''] ?? entrega.conceptoId ?? '',
      parte: 1 - (linea?.yaFacturadoDeLaEntrega ?? 0),
    };
  });
}

export function avisosDeLoPedido({ pedido, recibido }: LoPedido): AvisoDeLoPedido[] {
  const avisos: AvisoDeLoPedido[] = [];
  if (pedido.sinPrecio > 0) avisos.push('pedido_sin_precio');
  if (recibido.sinPrecio > 0) avisos.push('entregas_sin_precio');
  if (pedido.posibleRepetido || recibido.posibleRepetido) avisos.push('posible_repetido');
  return avisos;
}
