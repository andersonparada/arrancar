import type { SalidaDeObra } from '../../dominio/devolucion-de-obra.js';

/** Lo que la devolución de obra necesita saber del kardex; los movimientos se leen unidos a su documento (RLS por bodega). */
export interface ConsultasDeObra {
  /**
   * Las salidas a obra **vigentes** pedidas, con lo ya devuelto de cada una. Las que no existen, no son una salida a obra
   * vigente o son de una bodega que el usuario no ve, no salen.
   */
  salidasDeObra(movimientoIds: readonly string[]): Promise<SalidaDeObra[]>;
  /** Las devoluciones de obra vigentes de esa salida, como «Devolución de obra 3». */
  devolucionesVigentesDe(documentoId: string): Promise<string[]>;
}
