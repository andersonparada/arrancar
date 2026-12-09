import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Solo un posfechado de la carga inicial, vigente y sin origen, se liga a un pago de otro módulo. */
export class ChequeDeAperturaNoLigable extends ReglaDeNegocioInfringida {
  readonly codigo = 'cheque_de_apertura_no_ligable';

  constructor() {
    super(
      'Solo se liga un cheque posfechado de la carga inicial que esté vigente (sin anular ni revertir) y que no tenga ya otro origen.',
    );
  }
}

/** Solo un débito vigente, posterior al corte, que no sea de la carga inicial ni un inverso, sirve de pago sustituto. */
export class PagoSustitutoNoLigable extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sustituto_no_ligable';

  constructor() {
    super(
      'Como pago sustituto solo sirve un cheque o una nota de débito vigente (sin anular ni revertir), posterior al corte y que no sea de la carga inicial.',
    );
  }
}

/** Un pago que ya registró otro módulo lo contabiliza ese módulo: ligarlo duplicaría el registro en Contabilidad. */
export class PagoSustitutoConOrigen extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sustituto_con_origen';

  constructor() {
    super(
      'Este movimiento ya lo registró otro módulo y ese módulo lo contabiliza. Si la factura se registró dos veces, revíselo con su contador.',
    );
  }
}

/** Una nota marcada para Cuentas por pagar ya la va a registrar ese módulo: ligarla también duplicaría el registro. */
export class PagoSustitutoMarcado extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sustituto_marcado';

  constructor() {
    super(
      'Esta nota está marcada para Cuentas por pagar y ese módulo la contabiliza. Desmárquela antes de usarla como pago sustituto.',
    );
  }
}

/** El pago ligado es de un solo cheque: su monto debe ser exactamente el del cheque. */
export class MontoDistintoDelCheque extends ReglaDeNegocioInfringida {
  readonly codigo = 'monto_distinto_del_cheque';

  constructor(montoDelCheque: string, montoDelPago: string) {
    super(`El cheque es de Q${montoDelCheque} y el pago es de Q${montoDelPago}: deben ser iguales.`);
  }
}

/** Solo una nota de crédito vigente y suelta (sin origen, transferencia ni saldo inicial) se liga a un documento de otro módulo. */
export class NotaDeCreditoNoLigable extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_de_credito_no_ligable';

  constructor() {
    super(
      'Solo se liga una nota de crédito vigente (sin anular ni revertir) que no sea saldo inicial, inverso ni de una transferencia.',
    );
  }
}

/** Una nota marcada para otro módulo (p. ej. un cobro a cliente) la contabiliza ese módulo: ligarla a un depósito de caja la dejaría con el concepto equivocado. */
export class NotaMarcadaNoLigable extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_marcada_no_ligable';

  constructor() {
    super(
      'Esta nota está marcada para otro módulo y ese módulo la contabiliza. Desmárquela antes de ligarla a un depósito.',
    );
  }
}
