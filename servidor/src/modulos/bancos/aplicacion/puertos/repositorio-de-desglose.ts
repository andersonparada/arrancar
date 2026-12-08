/** Una línea del reparto por concepto tal como se guarda: el concepto y su parte del monto (dos decimales). */
export interface LineaDeDesgloseGuardada {
  conceptoId: string;
  monto: string;
  /**
   * Su parte del equivalente en quetzales del movimiento (mayor residuo: la suma cuadra al centavo). Solo viene si el
   * movimiento es en moneda extranjera; sin ella, es igual a `monto`.
   */
  montoEnQuetzales?: string;
}

/** Guarda el reparto por concepto de un movimiento (`bancos.desglose_de_movimientos`). */
export interface RepositorioDeDesglose {
  /** Reemplaza todas las líneas del movimiento por estas; sin líneas, las quita. */
  reemplazar(empresaId: string, movimientoId: string, lineas: LineaDeDesgloseGuardada[]): Promise<void>;
}
