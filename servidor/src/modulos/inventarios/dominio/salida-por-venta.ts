import type { PlanDeDocumento } from './plan-de-documento.js';
import { planDeSalidaConOrigen, type SalidaConOrigenEscrita } from './salida-con-origen.js';

export type SalidaPorVentaEscrita = SalidaConOrigenEscrita;

/**
 * Revisa la salida que ordena una venta (§7.1): sale de la bodega de la caja, al costo del método, y queda ligada a su
 * origen (la venta, o su línea en una descarga posterior).
 * @throws DocumentoInvalido si no hay renglones, alguna cantidad no es positiva o falta el origen.
 */
export const planDeSalidaPorVenta = (datos: SalidaPorVentaEscrita): PlanDeDocumento =>
  planDeSalidaConOrigen('salida_por_venta', datos);
