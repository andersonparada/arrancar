import type { BaseDeCostoAdicional } from '../../dominio/costo-adicional.js';

/** Lo que pide quien registra un costo adicional: de dónde sale, cuánto es y a qué recepciones se reparte. */
export interface SolicitudDeCostoAdicional {
  fecha: string;
  /** La línea de la factura del libro que lo respalda; nula si se escribe un soporte. */
  lineaId: string | null;
  /** El documento que lo respalda cuando no pasa por el libro («DUCA 26-0000123»); nulo si hay línea. */
  soporte: string | null;
  /** Dinero como texto, positivo. */
  monto: string;
  base: BaseDeCostoAdicional;
  observaciones: string | null;
  entradas: Array<{
    movimientoDeEntradaId: string;
    /** Dinero como texto; solo con la base `manual`. */
    parte: string | null;
  }>;
}
