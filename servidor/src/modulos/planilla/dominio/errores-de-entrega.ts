import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Anular un anticipo pagado por Bancos reversa la entrega entera: con abonos vigentes el saldo quedaría en contra. */
export class AnticipoConAbonos extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_con_abonos';

  constructor() {
    super(
      'Este anticipo tiene abonos. Si el trabajador devolvió el dinero, no lo anule: registre un abono por lo que falta y quedará terminado. Si los abonos se registraron por error, anúlelos primero',
    );
  }
}

export class AnticipoConReintegros extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_con_reintegros';

  constructor() {
    super('Este anticipo tiene reintegros vigentes; revíselos primero');
  }
}

export class AnticipoConCondonacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_con_condonacion';

  constructor() {
    super('Parte de este anticipo ya se condonó; consulte a su contador');
  }
}

/** El movimiento de Bancos respalda un abono o un reintegro vigente: se anula desde Planilla, sin dar nombre ni monto. */
export class MovimientoDeAbonoOReintegro extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_abono_o_reintegro';

  constructor() {
    super(
      'Este movimiento es de un abono o reintegro de Planilla. Anúlelo desde Planilla, en el descuento del trabajador',
    );
  }
}

/** El movimiento de Bancos respalda el pago de un anticipo: se anula desde Planilla. */
export class MovimientoDeAnticipo extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_anticipo';

  constructor() {
    super('Ese movimiento respalda el pago de un anticipo de salario: anule el anticipo desde Planilla.');
  }
}
