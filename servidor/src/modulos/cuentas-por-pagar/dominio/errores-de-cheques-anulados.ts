import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { fechaLegible } from './avisos.js';

/** La fecha en que se cumplió la prescripción la elige el usuario: no antes del inverso ni en el futuro. */
export class FechaDePrescripcionInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_prescripcion_invalida';

  constructor(fechaDelInverso: string) {
    super(
      `La fecha en que se cumplió el plazo no puede ser anterior a la anulación del cheque (${fechaLegible(fechaDelInverso)}) ni futura.`,
      { campo: 'fecha' },
    );
  }
}

/** Un dato de la decisión que falta o no sirve para su causa; `detalles.campo` dice cuál. */
export class DatoDeDecisionInvalido extends DatoInvalido {
  readonly codigo = 'dato_de_decision_invalido';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** El documento original de una deuda reconocida es un cargo: una nota de crédito no se debe. */
export class DeudaSinTipoValido extends DatoInvalido {
  readonly codigo = 'deuda_sin_tipo_valido';

  constructor() {
    super('Elija el tipo del documento original: una nota de crédito no es una deuda.', { campo: 'tipo' });
  }
}

/** El pago en efectivo que se cita ya lo contabiliza Cuentas por pagar: no sustituye al cheque anulado. */
export class PagoSustitutoRegistradoAqui extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sustituto_con_origen';

  constructor() {
    super(
      'Un pago registrado en Cuentas por pagar ya está contabilizado: no sirve como pago sustituto. Si la factura se registró dos veces, revíselo con su contador.',
    );
  }
}

/** La fecha del pago sustituto en efectivo debe ser desde el inicio de operaciones y no futura. */
export class FechaDelPagoSustitutoInvalida extends DatoInvalido {
  readonly codigo = 'fecha_del_pago_sustituto_invalida';

  constructor(inicio: string) {
    super(`La fecha del pago debe ser desde el inicio de operaciones (${fechaLegible(inicio)}) y no futura.`, {
      campo: 'fecha',
    });
  }
}

/** El pago sustituto lo mueve Bancos o lo ligó una decisión: no se anula ni se cambia desde allá. */
export class PagoSustitutoLigadoADecision extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sustituto_ligado_a_decision';

  constructor() {
    super(
      'Este movimiento es el pago de una deuda de cheque de apertura anulado. Deshaga primero la decisión en Cheques de apertura anulados.',
    );
  }
}
