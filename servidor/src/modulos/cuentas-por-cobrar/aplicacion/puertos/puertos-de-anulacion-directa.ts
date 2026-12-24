import type { ParteRevisada } from '../../dominio/devolucion-de-venta-directa.js';

/** Lo que solo hace falta al anular una venta sin caja. */
export interface AnulacionDirectaDeVenta {
  /** Quien vendió y quienes anotaron sus recibos: no autorizan «No se cobró» si otra persona puede. */
  quienesVendieronOCobraron(ventaId: string): Promise<string[]>;
  /** El recibo directo que nació de cada pago, con su medio de regreso. Dos iguales son intercambiables. */
  recibosDeLosPagos(ventaId: string, partes: readonly ParteRevisada[]): Promise<Map<string, ParteRevisada>>;
  anotarEnRecibos(recibos: ReadonlyMap<string, ParteRevisada>): Promise<void>;
}
