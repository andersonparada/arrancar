import type { SalidaDevolvible } from '../../dominio/devolucion-de-venta.js';

/**
 * Lo que las órdenes de venta necesitan saber del kardex. Los movimientos se leen unidos a su documento (R-3), así que
 * la seguridad por bodega también rige aquí.
 */
export interface ConsultasDeVentas {
  /**
   * Las salidas **vigentes** de venta pedidas, con lo ya devuelto de cada una. Las que no existen, no son de una venta
   * vigente o son de una bodega que el usuario no ve, no salen.
   */
  salidasDevolvibles(movimientoIds: readonly string[]): Promise<SalidaDevolvible[]>;
  /** Los documentos de devolución vigentes de las salidas de ese documento: su número y clase. */
  devolucionesVigentesDe(documentoId: string): Promise<string[]>;
}
