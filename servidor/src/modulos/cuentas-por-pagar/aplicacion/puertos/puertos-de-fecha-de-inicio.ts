/** Lo que Cuentas por pagar pregunta a sus datos para aceptar una fecha de inicio nueva. */
export interface SaldosInicialesPorFecha {
  /** Cuántos saldos iniciales de la empresa activa tienen emisión igual o posterior a la fecha (`AAAA-MM-DD`). */
  contarEmitidosDesde(fecha: string): Promise<number>;
  /**
   * La fecha del primer movimiento de un saldo inicial, si al corte que quedaría con la fecha de inicio nueva (el día
   * anterior) alguno ya no vale lo que se cargó; `null` si todos lo valen.
   */
  primerMovimientoAntesDe(fechaDeInicio: string): Promise<string | null>;
}
