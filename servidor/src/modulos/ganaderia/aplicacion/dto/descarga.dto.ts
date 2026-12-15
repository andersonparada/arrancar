/**
 * De qué bodega y cuánto se saca de Inventarios al aplicar un producto o suministrar alimento. La cantidad va en la
 * unidad base del artículo. El concepto de gasto es lo que Contabilidad lleva a gasto (GA-1); sin él, la salida no va a
 * gasto.
 */
export interface DescargaSolicitada {
  bodegaId: string;
  cantidad: string;
  conceptoDeGastoId: string | null;
  /** El lote de Inventarios del que sale, obligatorio si el artículo maneja lotes. */
  loteId?: string | null;
}
