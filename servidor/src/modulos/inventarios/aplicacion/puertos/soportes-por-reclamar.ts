/** Un archivo subido antes de la orden que todavía no es de ninguna línea de ajuste. */
export interface SoportesPorReclamar {
  /** Lo bloquea hasta el fin de la transacción. @throws SoporteNoValido si no sirve o ya se usó. */
  exigirNuevo(archivoId: string): Promise<void>;
}
