/** La factura que corrige una nota: con `documentoId` está en el libro; sin él es del sistema anterior. */
export interface FacturaAfectada {
  documentoId?: string | null;
  fechaEmision: string;
}

/**
 * La fecha con que una compra del libro entra a la contabilidad: su emisión o, si es anterior, la fecha de inicio vigente
 * de la empresa. No la que guardó el evento, que es la del día del registro.
 */
export function fechaDeEfectoDeLaCompra(fecha: string, inicioDeLaEmpresa: string | null): string {
  return inicioDeLaEmpresa && inicioDeLaEmpresa > fecha ? inicioDeLaEmpresa : fecha;
}

/** Con qué fecha se compara la factura que corrige una nota: la de su partida si está en el libro; si no, su emisión. */
export function fechaDeLaFacturaAfectada(factura: FacturaAfectada, inicioDeLaEmpresa: string | null): string {
  if (!factura.documentoId) return factura.fechaEmision;
  return fechaDeEfectoDeLaCompra(factura.fechaEmision, inicioDeLaEmpresa);
}
