import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Un dato del abono no cumple sus reglas (monto, quién recibió el efectivo o motivo). */
export class AbonoInvalido extends DatoInvalido {
  readonly codigo: string = 'abono_invalido';
}

/** El abono pasa de lo que el trabajador debe todavía. */
export class AbonoExcedeElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_excede_el_saldo';

  constructor(saldo: string) {
    super(`El abono no puede pasar del saldo del descuento (Q ${saldo}).`, { campo: 'monto' });
  }
}

/** Solo un anticipo o una deuda con el patrono vigente recibe abonos (§37.4). */
export class DescuentoNoSeAbona extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_no_se_abona';

  constructor() {
    super('Solo un anticipo o una deuda con el patrono vigente recibe abonos.');
  }
}

/** Con Bancos activo el abono entra por un depósito: falta la cuenta donde se depositó. */
export class AbonoSinCuentaDeDeposito extends DatoInvalido {
  readonly codigo = 'abono_sin_cuenta_de_deposito';

  constructor() {
    super('Bancos está activo: elija la cuenta de la empresa donde se depositó el abono.', {
      campo: 'cuentaBancariaId',
    });
  }
}

/** El descuento ya se cerró por otro camino: anular el abono dejaría saldo sin cobrar y sin rastro (CT art. 99). */
export class AbonoDeDescuentoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_de_descuento_cerrado';

  constructor(
    mensaje = 'Este descuento ya se cerró; anular el abono aumentaría lo perdonado sin registrarlo. Corríjalo por su camino o consulte a su contador.',
  ) {
    super(mensaje);
  }
}

/** Lo que dicen los dos rechazos de un descuento que cerró un finiquito (§37.18, decisión 3). */
export const MENSAJE_DE_CIERRE_EN_FINIQUITO =
  'Este descuento se cerró en el finiquito. Anule primero el finiquito o consulte a su contador';

/** La planilla tiene líneas de un descuento que después cerró un finiquito: primero se anula el finiquito. */
export class PlanillaConDescuentoEnFiniquito extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_descuento_en_finiquito';

  constructor() {
    super(MENSAJE_DE_CIERRE_EN_FINIQUITO);
  }
}

export class AbonoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_ya_anulado';

  constructor() {
    super('Ese abono ya está anulado.');
  }
}

/** Con `bloquear`, quien registró o pagó el anticipo o la deuda no recibe el abono en efectivo (decisión 12 de §37.11). */
export class AbonaQuienRegistroOPago extends ReglaDeNegocioInfringida {
  readonly codigo = 'abona_quien_registro_o_pago';

  constructor() {
    super('Este abono en efectivo debe registrarlo otra persona distinta de quien registró o pagó el descuento.');
  }
}

/** Con `bloquear`, quien registró un abono no lo anula. */
export class AnulaQuienAbono extends ReglaDeNegocioInfringida {
  readonly codigo = 'anula_quien_abono';

  constructor() {
    super('Este abono debe anularlo otra persona distinta de quien lo registró.');
  }
}

/** El descuento de una planilla se cerró después por otro camino (condonación o anulación): no se reabre. */
export class PlanillaConDescuentoCondonado extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_descuento_condonado';

  constructor(causa: 'condonacion' | 'anulacion') {
    super(
      causa === 'condonacion'
        ? 'Un descuento de esta planilla se condonó después, por eso no se puede anular. Si se condonó por error, anule ' +
            'primero la condonación, en el descuento de la persona; si otra planilla aprobada ya la tomó, anule antes esa ' +
            'planilla. Si de verdad se le perdonó, deje la condonación como está y consulte a su contador'
        : 'Un descuento de esta planilla se anuló después, por eso la planilla no se puede anular. Consulte a su contador',
    );
  }
}

/** Bancos no puede revertir el depósito del abono (conciliado, período cerrado…): el abono no se anula. */
export class AbonoSinReversaEnBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_sin_reversa_en_bancos';

  constructor(motivo: string) {
    super(`El depósito de este abono no se puede revertir en Bancos: ${motivo}`);
  }
}

/** Lo condonado después del reintegro ya lo contó: anularlo cambiaría lo que se perdonó. */
export class ReintegroYaCondonado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_ya_condonado';

  constructor() {
    super('Este reintegro ya se contó en lo que se condonó; consulte a su contador.');
  }
}

/** Un reintegro de un descuento anulado no se toca. */
export class ReintegroDeDescuentoAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_de_descuento_anulado';

  constructor() {
    super('El descuento está anulado; su reintegro no se puede anular.');
  }
}

/** Una planilla aprobada ya pagó el reintegro. */
export class ReintegroYaPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_ya_pagado';

  constructor() {
    super(
      'Una planilla aprobada ya pagó este reintegro. Se corrige anulando esa planilla; si no procede, consulte a su contador.',
    );
  }
}

/** Bancos no puede revertir el pago del reintegro (conciliado, cheque cobrado, período cerrado…). */
export class ReintegroSinReversaEnBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_sin_reversa_en_bancos';

  constructor(motivo: string) {
    super(`El pago de este reintegro no se puede revertir en Bancos: ${motivo}`);
  }
}

export class ReintegroInvalido extends DatoInvalido {
  readonly codigo = 'reintegro_invalido';
}

/** Solo se devuelve lo que de verdad se descontó (o lo cobrado de más, si el descuento ya terminó). */
export class ReintegroExcedeLoDescontado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_excede_lo_descontado';

  constructor(maximo: string, condonado = false) {
    const antes = condonado ? ' Si se condonó por error, anule primero la condonación.' : '';
    super(
      `Solo se pueden reintegrar Q${maximo} de este descuento. Para más, anule la planilla que lo descontó.${antes}`,
    );
  }
}

/** La forma del reintegro no corresponde a la configuración o le faltan datos. */
export class ReintegroSinMedio extends DatoInvalido {
  readonly codigo = 'reintegro_sin_medio';
}

/** Lo que se reintegró salió de lo que esa planilla descontó: anularla lo devolvería dos veces. */
export class PlanillaConReintegro extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_reintegro';

  constructor() {
    super(
      'A un descuento de esta planilla ya se le hizo un reintegro. Anule primero el reintegro y luego la planilla.',
    );
  }
}

/** Quien registra no paga en el acto cuando la empresa bloquea la separación de funciones. */
export const MENSAJE_DE_SEPARACION_DEL_REINTEGRO =
  'Quien registra un reintegro no lo paga: elija «Dejarlo por pagar» para que lo pague otra persona.';

/** La empresa pidió una segunda persona para ese pago: el reintegro no sale al momento. */
export class ReintegroRequiereAprobacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_requiere_aprobacion_en_bancos';

  constructor(mensaje = 'Bancos pide aprobación para este pago. Puede devolverlo con la próxima planilla') {
    super(mensaje);
  }
}

/** Devolver con la planilla un reintegro que se paga por Bancos solo vale cuando Bancos pide aprobación. */
export class ReintegroSinAprobacionPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_sin_aprobacion_pendiente';

  constructor() {
    super('La empresa paga los reintegros por Bancos y este pago no pide aprobación: págelo por Bancos.');
  }
}
