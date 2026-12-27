import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de un movimiento de cabezas no cumple sus reglas. */
export class MovimientoInvalido extends DatoInvalido {
  readonly codigo = 'movimiento_de_lote_invalido';
}

/** La operación es de los lotes por cabezas y el lote se lleva por animal (o al revés). */
export class LoteDeOtroManejo extends DatoInvalido {
  readonly codigo = 'lote_de_otro_manejo';
}

/** El saldo de cabezas quedaría negativo algún día. */
export class SaldoDeLoteInsuficiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_de_lote_insuficiente';
}

/** Las muertes y los descartes del día pasan el tope que se anota sin causa: toda la captura la pide. */
export class MortalidadPideCausa extends ReglaDeNegocioInfringida {
  readonly codigo = 'mortalidad_pide_causa';
}

/** El movimiento es de una compra, una venta, una baja o un traslado: se anula en su documento. */
export class MovimientoDeUnDocumento extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_un_documento';
}

/** Falta una fila de lo que se anula: su lote está hoy en una finca que el operador no ve. */
export class LoteFueraDeLaVista extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_fuera_de_la_vista';

  constructor() {
    super('Uno de los lotes está hoy en una finca que usted no ve: pida la anulación a quien tenga acceso a ella.');
  }
}

/** El paso, con esa fecha, se llevaría cabezas que una aplicación posterior dice haber tratado en el lote. */
export class PasoAntesDeUnaAplicacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'paso_antes_de_una_aplicacion';
}

/** Ya salieron cabezas del lote sin el retiro de carne que ahora se le anota: se anula ese paso primero. */
export class PasoSinRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'paso_sin_retiro';
}

/** La salida, con esa fecha, dejaría sin cabezas a una aplicación posterior: la carne se iría sin su retiro. */
export class SalidaAntesDeUnaAplicacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_antes_de_una_aplicacion';
}

/** Anular devolvería las cabezas sin lo que se les aplicó en el lote que las recibió. */
export class AnulacionSinRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_sin_retiro';
}

/** El lote se trasladó de finca después: lo anterior ya no se cambia sin anular antes el traslado. */
export class AnteriorAUnTraslado extends ReglaDeNegocioInfringida {
  readonly codigo = 'anterior_a_un_traslado';
}
