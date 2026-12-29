import type { ReceptorPedido } from '../../dominio/reemision-de-factura.js';
import type { SolicitudDeVenta } from './venta.dto.js';

/** Una venta que se factura con el certificador de la empresa: la forma es una forma con certificador. */
export interface SolicitudDeVentaConCertificador extends SolicitudDeVenta {
  /** El nombre para la factura a consumidor final; una venta sin ficha no crea cliente. */
  nombreDelConsumidorFinal: string | null;
}

export interface SolicitudDeCorreccionDeFactura {
  ventaId: string;
  /** A nombre de quién sale ahora; sin él, como estaba. El cliente de la venta no cambia. */
  receptor?: ReceptorPedido | null | undefined;
  conFechaDeHoy: boolean;
}
