import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Rechazar o cancelar pide el motivo (hasta 300 letras). */
export class MotivoDeSolicitudInvalido extends DatoInvalido {
  readonly codigo = 'motivo_de_solicitud_invalido';

  constructor() {
    super('Escriba el motivo (hasta 300 letras).');
  }
}

/** La referencia del banco es un texto de hasta 150 letras. */
export class ReferenciaDelBancoInvalida extends DatoInvalido {
  readonly codigo = 'referencia_del_banco_invalida';

  constructor() {
    super('Escriba la referencia del banco (hasta 150 letras).');
  }
}

/** Defensa del dominio: lo que ya se resolvió no se vuelve a resolver (la aplicación avisa antes con su propio error). */
export class SolicitudNoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_no_pendiente';

  constructor() {
    super('La solicitud ya fue resuelta.');
  }
}

/** La referencia del banco solo se registra en lo aprobado. */
export class SolicitudNoAprobada extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_no_aprobada';

  constructor() {
    super('Solo se registra la referencia del banco de una solicitud aprobada.');
  }
}

/** Un cheque no lleva referencia del banco: ya tiene su número. */
export class SolicitudSinReferenciaDelBanco extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_sin_referencia_del_banco';

  constructor() {
    super('Un cheque no lleva referencia del banco: solo las notas de débito y las transferencias.');
  }
}
