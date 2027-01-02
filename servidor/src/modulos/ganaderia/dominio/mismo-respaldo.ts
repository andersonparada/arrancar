/** El documento que respalda una venta de ganado: él y, si la tiene, su factura del Libro de ventas. */
export interface Respaldo {
  documentoId: string;
  facturaId: string | null;
}

/** Una venta de Ventas y cobros y una factura que la cubre. */
export interface ParDeVentaYFactura {
  ventaId: string;
  facturaId: string;
}

/**
 * Todos los ids que son el mismo respaldo: el documento, su factura, las facturas de esa venta y las ventas que cubre
 * cada factura (una puede cubrir varias). Dos respaldos chocan si comparten alguno.
 */
export function idsDelRespaldo(
  { documentoId, facturaId }: Respaldo,
  pares: readonly ParDeVentaYFactura[],
): Set<string> {
  const ids = new Set(facturaId ? [documentoId, facturaId] : [documentoId]);
  for (const par of pares) if (ids.has(par.ventaId)) ids.add(par.facturaId);
  for (const par of pares) if (ids.has(par.facturaId)) ids.add(par.ventaId);
  return ids;
}
