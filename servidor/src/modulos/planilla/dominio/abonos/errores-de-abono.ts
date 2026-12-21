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
