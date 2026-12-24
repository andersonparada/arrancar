import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { DescuentoInvalido } from '../errores-de-descuento.js';

/** Nunca se registra el nuevo total encima de la orden vigente: se registra solo la diferencia (§43.6). */
export class OficioConNuevoTotal extends DescuentoInvalido {
  override readonly codigo = 'oficio_con_nuevo_total';

  constructor(diferencia: string | null) {
    const cuanto = diferencia === null ? 'solo lo que aumenta' : `solo la diferencia: ${diferencia}`;
    super(`Ya hay una orden vigente con ese expediente. No registre el nuevo total; registre ${cuanto}.`);
  }
}

/** Con otra orden vigente del mismo expediente falta decir qué trae el oficio: la pantalla lo pregunta con este código. */
export class FaltaQueTraeElOficio extends DescuentoInvalido {
  override readonly codigo = 'falta_que_trae_el_oficio';

  constructor() {
    super('Ya hay una orden vigente con ese expediente: diga si el oficio trae solo el aumento u otra parte.');
  }
}

export class ResolucionInvalida extends DatoInvalido {
  readonly codigo = 'resolucion_invalida';
}

export class ResolucionNoPermiteDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_no_permite_devolver';

  constructor() {
    super('Solo se devuelve con un levantamiento, o una resolución sobre lo retenido, que ordene devolver.');
  }
}

export class DevolucionExcedeLoDevolvible extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_excede_lo_devolvible';

  constructor(maximo: number) {
    super(`Solo se pueden devolver Q${deCentavos(Math.max(0, maximo))}: lo demás está comprometido o no se puede.`);
  }
}

export class ReintegroDeEmbargoSinAutorizacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_sin_autorizar';

  constructor() {
    super('Lo retenido de un embargo solo se devuelve con la devolución autorizada por otra persona.');
  }
}

export class QuienAutorizoNoDevuelve extends ReglaDeNegocioInfringida {
  readonly codigo = 'devuelve_otra_persona';

  constructor() {
    super('Quien autorizó la devolución no la registra ni la paga.');
  }
}

export class DevolucionSinCheque extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_sin_cheque';

  constructor() {
    super('La devolución de un embargo no sale por cheque: use una transferencia o la próxima planilla.');
  }
}

export class DevolucionExcedeLoAutorizado extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_excede_lo_autorizado';

  constructor(maximo: number) {
    super(`La devolución autorizada solo alcanza para Q${deCentavos(Math.max(0, maximo))}.`);
  }
}

export class AutorizacionDesactualizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_desactualizada';

  constructor() {
    super('Lo que decía la solicitud cambió desde que se pidió: retírela y pida otra.');
  }
}

export class SolicitudYaPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_ya_pendiente';

  constructor() {
    super('Esta orden ya tiene una solicitud de ese tipo pendiente: resuélvala o retírela antes.');
  }
}

export class ResolucionRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_requerida';

  constructor() {
    super('Para terminar este descuento registre la resolución que lo ordena y elíjala: lo autoriza otra persona.');
  }
}

export class AutorizacionNoSeQuita extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_que_no_se_quita';

  constructor() {
    super('Esa autorización ya se usó o ya no está vigente.');
  }
}

export class AnulacionSinNadaQueConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_sin_confirmar';

  constructor() {
    super('Solo se confirma como error de registro un descuento que ya está anulado.');
  }
}

export class ResolucionNoOrdenaCesar extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_no_ordena_cesar';

  constructor() {
    super('Solo se termina con un levantamiento, o con una reducción o aclaración: esa resolución no ordena cesar.');
  }
}

export class ResolucionTodaviaNoRige extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_todavia_no_rige';

  constructor(desde: string) {
    super(
      `La resolución ordena dejar de retener desde el ${desde.split('-').reverse().join('/')}: hasta ese día se sigue reteniendo.`,
    );
  }
}

export class CambioDeLaOrdenInvalido extends DatoInvalido {
  readonly codigo = 'cambio_de_la_orden_invalido';
}
