import type { SolicitudDeVenta } from './venta.dto.js';

/** Una venta que se factura con el certificador de la empresa: la forma es una forma con certificador. */
export interface SolicitudDeVentaConCertificador extends SolicitudDeVenta {
  /** El nombre para la factura a consumidor final; una venta sin ficha no crea cliente. */
  nombreDelConsumidorFinal: string | null;
}
