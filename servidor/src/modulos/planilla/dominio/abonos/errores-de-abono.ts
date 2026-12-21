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

/** Con Bancos activo el abono entra por un depósito de Bancos, que todavía no está disponible en Planilla (§37.4). */
export class AbonoConBancosActivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_con_bancos_activo';

  constructor() {
    super(
      'Bancos está activo: el abono debe entrar por un depósito de Bancos. Ese camino todavía no está disponible en Planilla.',
    );
  }
}

/** El descuento ya se cerró por otro camino: anular el abono dejaría saldo sin cobrar y sin rastro (CT art. 99). */
export class AbonoDeDescuentoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'abono_de_descuento_cerrado';

  constructor() {
    super(
      'Este descuento ya se cerró; anular el abono aumentaría lo perdonado sin registrarlo. Corríjalo por su camino o consulte a su contador.',
    );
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

/** El descuento de una planilla se cerró después por otro camino (condonación, anulación o finiquito): no se reabre. */
export class PlanillaConDescuentoCondonado extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_descuento_condonado';

  constructor() {
    super(
      'Un descuento de esta planilla se condonó después. Anule primero la condonación y luego la planilla, o consulte a su contador.',
    );
  }
}
