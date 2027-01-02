import type { ModuloDeDocumentoDeVenta } from './tipos-de-salida.js';

/** El documento que respalda una venta de ganado: una factura del Libro de ventas o una venta de Ventas y cobros. */
export interface Respaldo {
  modulo: ModuloDeDocumentoDeVenta;
  documentoId: string;
}

/** Una venta de Ventas y cobros y una factura que la cubre (una factura puede cubrir varias). */
export interface ParDeVentaYFactura {
  ventaId: string;
  facturaId: string;
}

const ventasDe = (respaldos: readonly Respaldo[]) =>
  respaldos.filter((r) => r.modulo === 'cuentas-por-cobrar').map((r) => r.documentoId);
const facturasDe = (respaldos: readonly Respaldo[]) =>
  respaldos.filter((r) => r.modulo === 'libro-de-ventas').map((r) => r.documentoId);

/** Los ids cuyas facturas o ventas hay que preguntar. */
export const porPreguntar = (respaldos: readonly Respaldo[]) => ({
  ventaIds: ventasDe(respaldos),
  facturaIds: facturasDe(respaldos),
});

const cubre = (factura: Respaldo, venta: Respaldo, pares: readonly ParDeVentaYFactura[]) =>
  factura.modulo === 'libro-de-ventas' &&
  venta.modulo === 'cuentas-por-cobrar' &&
  pares.some((par) => par.facturaId === factura.documentoId && par.ventaId === venta.documentoId);

/**
 * Dos respaldos chocan si son el mismo documento, o si uno es una factura del Libro y el otro una venta que esa factura
 * cubre. Compartir solo la factura no es choque: dos ventas distintas de una misma factura respaldan cada una lo suyo.
 */
export function chocan(a: Respaldo, b: Respaldo, pares: readonly ParDeVentaYFactura[]): boolean {
  if (a.modulo === b.modulo) return a.documentoId === b.documentoId;
  return cubre(a, b, pares) || cubre(b, a, pares);
}

/** De lo preguntado por un candidato, solo lo suyo: preguntar por una venta trae también las otras de su factura. */
export function paresDelCandidato(candidato: Respaldo, pares: readonly ParDeVentaYFactura[]): ParDeVentaYFactura[] {
  const campo = candidato.modulo === 'cuentas-por-cobrar' ? 'ventaId' : 'facturaId';
  return pares.filter((par) => par[campo] === candidato.documentoId);
}

/**
 * Los ligados cuyos pares hay que preguntar para ofrecer la lista de un módulo: al Libro le importan las facturas de las
 * ventas ligadas y a Ventas y cobros, las ventas de las facturas ligadas desde el Libro. No se juntan: volvería a
 * excluirse la otra venta de una misma factura.
 */
export function porPreguntarParaOfrecer(lista: ModuloDeDocumentoDeVenta, ligados: readonly Respaldo[]) {
  return lista === 'libro-de-ventas'
    ? { ventaIds: ventasDe(ligados), facturaIds: [] }
    : { ventaIds: [], facturaIds: facturasDe(ligados) };
}

/** Los documentos de la lista de un módulo que no se ofrecen porque ya respaldan otra venta de ganado. */
export function excluidosDe(
  lista: ModuloDeDocumentoDeVenta,
  ligados: readonly Respaldo[],
  pares: readonly ParDeVentaYFactura[],
): string[] {
  const delLibro = lista === 'libro-de-ventas';
  const propios = delLibro ? facturasDe(ligados) : ventasDe(ligados);
  const otros = new Set(delLibro ? ventasDe(ligados) : facturasDe(ligados));
  const cubiertos = pares
    .filter((par) => otros.has(delLibro ? par.ventaId : par.facturaId))
    .map((par) => (delLibro ? par.facturaId : par.ventaId));
  return [...new Set([...propios, ...cubiertos])];
}
