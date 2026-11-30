import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato propio de la tarjeta de crédito no cumple sus reglas. */
export class TarjetaInvalida extends DatoInvalido {
  readonly codigo = 'tarjeta_invalida';
}

/** Lo escrito como número de cuenta parece el número completo de una tarjeta (13 a 19 dígitos que pasan la prueba de Luhn). */
export class NumeroDeTarjetaCompleto extends DatoInvalido {
  readonly codigo = 'numero_de_tarjeta_completo';

  constructor() {
    super(
      'No escriba el número completo de la tarjeta: use el número de cuenta del estado de cuenta y los últimos 4 dígitos.',
    );
  }
}

/** Cambiar una cuenta con movimientos desde o hacia tarjeta cambia el sentido del saldo de toda su historia. */
export class TipoDeCuentaConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_de_cuenta_con_movimientos';

  constructor() {
    super('La cuenta ya tiene movimientos: no se puede cambiar su tipo desde o hacia tarjeta de crédito.');
  }
}

/** Una tarjeta de crédito no tiene chequeras ni cheques. */
export class TarjetaSinCheques extends ReglaDeNegocioInfringida {
  readonly codigo = 'tarjeta_sin_cheques';

  constructor() {
    super('Una tarjeta de crédito no tiene cheques ni chequeras.');
  }
}

/** Los intereses con ISR retenido son de las cuentas de depósito, no de una tarjeta. */
export class InteresesNoAplicanATarjeta extends ReglaDeNegocioInfringida {
  readonly codigo = 'intereses_no_aplican_a_tarjeta';

  constructor() {
    super('Los intereses con ISR retenido no aplican a una tarjeta de crédito: registre el cargo con su concepto.');
  }
}

/** Una transferencia entre dos tarjetas no existe: el pago o el adelanto es entre una tarjeta y una cuenta de depósito. */
export class TransferenciaEntreTarjetas extends ReglaDeNegocioInfringida {
  readonly codigo = 'transferencia_entre_tarjetas';

  constructor() {
    super('No se puede transferir entre dos tarjetas de crédito.');
  }
}

/** El concepto de la transferencia solo se elige cuando una de las dos cuentas es una tarjeta de crédito. */
export class ConceptoDeTransferenciaNoAplica extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_transferencia_no_aplica';

  constructor() {
    super('El concepto solo se elige al pagar una tarjeta de crédito o al recibir un adelanto de ella.');
  }
}
