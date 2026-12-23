import type { NotaDeLaFactura } from '../../dominio/avisos-de-descarte.js';

/** Las notas de crédito vigentes de una factura del libro, por fecha de emisión (A-3 y A-4). */
export interface NotasDeLaFactura {
  de(documentoId: string): Promise<NotaDeLaFactura[]>;
}
