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
