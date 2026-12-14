/** Una cifra de la ley que soporte agregó, para dejar rastro en la bitácora de superacceso. */
export interface EntradaDeCifraAgregada {
  usuarioId: string;
  /** Tabla, cifra, vigencia, versión, valor y el valor anterior. */
  detalle: Record<string, unknown>;
}

/**
 * Bitácora de superacceso (`core.bitacora_superacceso`, sin empresa). Como las cifras no son de una empresa tampoco van a
 * `core.auditoria`. Se escribe en la misma transacción que la cifra: se guardan las dos o ninguna.
 */
export interface BitacoraDeCifras {
  registrarAgregada(entrada: EntradaDeCifraAgregada): Promise<void>;
}
