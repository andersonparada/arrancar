import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

/**
 * La nota no paga ya una factura anotada como pagada en el Libro de compras (la empresa dejó «Compras ya pagadas» y usa
 * Cuentas por pagar): aplicarla otra vez duplicaría el pago.
 */
export const sinPagarUnaCompra = (movimientoId: SQL | AnyColumn): SQL => sql`not exists (
  select 1 from libro_de_compras.pagos_de_documentos x
   where x.movimiento_bancario_id = ${movimientoId} and x.estado = 'vigente')`;
