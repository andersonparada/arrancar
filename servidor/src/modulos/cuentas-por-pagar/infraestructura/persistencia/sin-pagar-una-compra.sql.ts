import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

/**
 * La nota no paga ya una factura anotada como pagada en el Libro de compras (la empresa dejó «Compras ya pagadas» y usa
 * Cuentas por pagar): aplicarla otra vez duplicaría el pago.
 */
export const sinPagarUnaCompra = (movimientoId: SQL | AnyColumn): SQL => sql`not exists (
  select 1 from libro_de_compras.pagos_de_documentos x
   where x.movimiento_bancario_id = ${movimientoId} and x.estado = 'vigente')`;

/**
 * Con «Compras ya pagadas» encendida la nota no espera aquí, salvo la que ya tiene un pago vigente de este módulo.
 */
export const esperaEnCuentasPorPagar = (movimientoId: SQL | AnyColumn, enElLibro: boolean): SQL =>
  enElLibro
    ? sql`exists (select 1 from cuentas_por_pagar.pagos y where y.movimiento_id = ${movimientoId} and y.estado = 'vigente')`
    : sql`true`;
