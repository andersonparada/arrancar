import { and, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Los estados de una venta formal cuya factura todavía no existe. */
export const ESTADOS_SIN_FACTURA = ['por_certificar', 'en_contingencia', 'rechazado'] as const;

/** Solo lo vendido con una forma que certifica desde la venta: «Venta con factura» y lo de control no entran. */
export const CON_CERTIFICADOR = and(eq(formasDeVenta.id, ventas.formaId), eq(formasDeVenta.modoFel, 'certificador'));

export const sinFactura = inArray(ventas.estadoFiscal, [...ESTADOS_SIN_FACTURA]);

/** A esa fecha no tenía factura: no la tiene, o la que tiene se emitió después. */
export const sinFacturaAl = (fecha: string) => or(sinFactura, gt(ventas.fechaDeEmision, fecha));

/** Entregada a esa fecha y, si se anuló, después. */
export const entregadaYVigenteAl = (fecha: string) =>
  and(lte(ventas.fechaDeEntrega, fecha), or(isNull(ventas.fechaDeAnulacion), gt(ventas.fechaDeAnulacion, fecha)));

/** El total de la venta menos lo que se pagó en ella, en centavos. */
export const porPagarEnCentavos = sql<string>`((${ventas.total} - coalesce(
  (select sum(p.monto) from ${pagosDeVenta} p where p.venta_id = ${ventas.id}), 0)) * 100)::bigint`;
