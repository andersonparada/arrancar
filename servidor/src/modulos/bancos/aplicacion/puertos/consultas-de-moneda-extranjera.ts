/** El rango de fechas de la pregunta (inclusive, `AAAA-MM-DD`). */
export interface RangoDeLaPregunta {
  desde: string;
  hasta: string;
}

/** Los hechos de una cuenta en moneda extranjera en el rango, en centavos y en la moneda de la cuenta salvo lo dicho. */
export interface HechosDeCuentaExtranjera {
  cuentaBancariaId: string;
  nombre: string;
  moneda: string;
  /** El primer movimiento vigente de la cuenta hasta el fin del rango; `null` si no tiene ninguno. */
  fechaDelPrimerMovimiento: string | null;
  /** Saldo en libros al día anterior a `desde`. */
  saldoAlInicioCentavos: number;
  /** Saldo en libros a `hasta`. */
  saldoAlFinalCentavos: number;
  /** Suma con signo de los equivalentes en quetzales de lo registrado en el rango. */
  movimientosEnQuetzalesCentavos: number;
  /** Suma con signo de los equivalentes en quetzales de todo lo vigente hasta `hasta`. */
  valorEnQuetzalesCentavos: number;
  /** Cuántos movimientos vigentes tiene en el rango. */
  movimientosDelRango: number;
}

/** Una transferencia entre monedas distintas del rango, con su diferencial ya guardado. */
export interface ConversionDelRango {
  transferenciaId: string;
  fecha: string;
  numero: number | null;
  monedaOrigen: string;
  monedaDestino: string;
  montoOrigenCentavos: number;
  /** El equivalente en quetzales de la pata de salida. */
  valorDeSalidaEnQuetzalesCentavos: number;
  /** Positivo = ganancia. */
  diferencialEnQuetzalesCentavos: number;
}

/** Un movimiento en moneda extranjera que usó un tipo de referencia (con la fecha de su publicación). */
export interface MovimientoConTipoDeReferencia {
  movimientoId: string;
  cuentaBancariaId: string;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  moneda: string;
  fechaDelTipoDeCambio: string;
  tipoDeCambio: string;
  montoCentavos: number;
  montoEnQuetzalesCentavos: number;
  referencia: string | null;
}

/** Lo que Bancos informa a Multimoneda (§9.2). Corre dentro de la transacción de quien pregunta. */
export interface ConsultasDeMonedaExtranjera {
  /** Las cuentas distintas de GTQ con algún movimiento vigente hasta `hasta`. */
  cuentas(rango: RangoDeLaPregunta): Promise<HechosDeCuentaExtranjera[]>;
  /** Las transferencias vigentes del rango entre monedas distintas. */
  conversiones(rango: RangoDeLaPregunta): Promise<ConversionDelRango[]>;
  /** Los movimientos vigentes y no revertidos del rango, de cuentas extranjeras, con tipo de referencia. */
  movimientosConTipoDeReferencia(rango: RangoDeLaPregunta): Promise<MovimientoConTipoDeReferencia[]>;
}
