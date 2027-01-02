/**
 * El candado de la empresa sobre los documentos que respaldan ventas de ganado, hasta que termine la transacción. Se
 * toma en una sentencia propia y **antes de cualquier lectura**: en `read committed` cada sentencia ve lo confirmado, y
 * lo leído antes de esperar quedaría viejo. Orden de candados: módulos de ventas, `contabilidad.contabilizar`, este y
 * por último las filas de Ganadería.
 */
export interface CandadoDeRespaldos {
  /** Para quien liga, desliga o anula una venta de ganado: de uno en uno. */
  tomarExclusivo(): Promise<void>;
  /** Para quien marca un documento anulado: no se estorban entre sí, pero esperan a quien está ligando. */
  tomarCompartido(): Promise<void>;
}
