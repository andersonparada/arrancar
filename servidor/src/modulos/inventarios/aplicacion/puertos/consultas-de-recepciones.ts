import type { EntradaPesable } from '../../dominio/costo-adicional.js';
import type { EntradaDevolvible } from '../../dominio/devolucion.js';
import type { EntradaParaRepartir } from '../../dominio/rebaja.js';

/**
 * Lo que las devoluciones y rebajas necesitan saber de las entradas de las recepciones, y lo que los avisos del libro
 * necesitan saber de los documentos de la compra. Los movimientos se leen unidos a su documento (R-3).
 */
/** Lo de un movimiento de una entrada por facturar que quedó ligado a una factura. */
export interface LigadoDeLaFactura {
  documentoId: string;
  movimientoId: string;
  /** Diezmilésimas. */
  cantidad: bigint;
}

export interface ConsultasDeRecepciones {
  /**
   * Las entradas de recepciones **vigentes** pedidas, con lo ya devuelto de cada una. Las que no existen, no son de una
   * recepción vigente o son de una bodega que el usuario no ve, no salen.
   */
  /** Con `facturaId`, además lo ligado a ella de las entradas por facturar (se devuelve con su nota). */
  entradasDevolvibles(movimientoIds: readonly string[], facturaId?: string | null): Promise<EntradaDevolvible[]>;
  /** Los ids de las líneas marcadas como inventario de una factura del libro. */
  lineasMarcadas(documentoDeCompraId: string): Promise<string[]>;
  /** Las entradas vigentes de las recepciones de una factura del libro, en el orden del kardex. */
  entradasDeLaFactura(documentoDeCompraId: string): Promise<EntradaParaRepartir[]>;
  /**
   * Las entradas de recepciones **vigentes** pedidas, con el peso de su artículo, para repartirles un costo adicional.
   * Las que no existen, no son de una recepción vigente o son de una bodega que el usuario no ve, no salen.
   */
  entradasDeRecepciones(movimientoIds: readonly string[]): Promise<EntradaPesable[]>;
  /** Los documentos vigentes que dependen del documento (devoluciones y rebajas de sus entradas): su número y clase. */
  documentosQueDependenDe(documentoId: string): Promise<string[]>;
  /** Los documentos vigentes de Inventarios nacidos de una factura o nota del libro: su número y clase. */
  documentosDeLaCompra(documentoDeCompraId: string): Promise<string[]>;
  /** Lo ligado a la factura de cada entrada por facturar, por movimiento. */
  ligadoDeLaFactura(documentoDeCompraId: string): Promise<LigadoDeLaFactura[]>;
}
