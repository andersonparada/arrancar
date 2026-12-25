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

/** Cuando la separación de funciones bloquea, quien registró el anticipo no lo saca por un retiro (§37.29, 2). */
export class QuienRegistroNoEntregaElAnticipo extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_registro_no_paga_el_anticipo';

  constructor() {
    super('Quien registró el anticipo no puede asignarlo a un retiro ni entregarlo: debe hacerlo otra persona');
  }
}

/** Solo el custodio marca la entrega: si además registró el anticipo, ese retiro no sirve para él. */
export class CustodioRegistroElAnticipo extends ReglaDeNegocioInfringida {
  readonly codigo = 'custodio_registro_el_anticipo';

  constructor() {
    super(
      'El custodio de este retiro registró el anticipo y no puede entregarlo: asígnelo a un retiro con otro custodio',
    );
  }
}

/** La entrega que se quiere deshacer no está marcada: nunca se marcó o ya se deshizo (un segundo clic). */
export class EntregaNoEstaMarcada extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrega_no_esta_marcada';

  constructor() {
    super('Ese dinero no está marcado como entregado: no hay nada que deshacer');
  }
}

export class AnticipoYaDescontado extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_ya_descontado';

  constructor() {
    super('Una planilla aprobada ya descontó este anticipo: anule primero la planilla');
  }
}

export class AnticipoConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_con_movimientos';

  constructor() {
    super(
      'Este anticipo ya tiene movimientos (terminado, abonos, reintegros o condonaciones) y su entrega no se deshace',
    );
  }
}

/** Cuando la separación de funciones bloquea, deshacer lo hace otra persona. */
export class QuienMarcoNoDeshace extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_marco_no_deshace';

  constructor() {
    super('Quien entregó o registró este dinero no puede deshacer su entrega: debe hacerlo otra persona');
  }
}
