/**
 * El candado de la empresa sobre los documentos que respaldan ventas de ganado, hasta que termine la transacción. Se
 * toma en una sentencia propia y **antes de cualquier lectura**: en `read committed` cada sentencia ve lo confirmado, y
 * lo leído antes de esperar quedaría viejo. Se toma antes que las filas de Ganadería. Con `contabilidad.contabilizar` no
 * hay un orden fijo: la anulación de una factura o de una venta toma este al avisar, y el de contabilizar cuando publica
 * un evento que se contabiliza, que puede ser después. No hay espera cruzada porque quien toma el exclusivo no
 * contabiliza: ningún evento de venta de ganado tiene partida. Si un día la tiene, hay que fijar el orden entre los dos.
 */
export interface CandadoDeRespaldos {
  /** Para quien liga, desliga o anula una venta de ganado: de uno en uno. */
  tomarExclusivo(): Promise<void>;
  /** Para quien marca un documento anulado: no se estorban entre sí, pero esperan a quien está ligando. */
  tomarCompartido(): Promise<void>;
}
