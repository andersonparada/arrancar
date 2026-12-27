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

  constructor(
    mensaje = 'Solo se devuelve con un levantamiento, o una resolución sobre lo retenido, que ordene devolver.',
  ) {
    super(mensaje);
  }

  static porOtraPosterior(): ResolucionNoPermiteDevolver {
    return new ResolucionNoPermiteDevolver(
      'Una resolución posterior manda entregar lo retenido o no pagarlo: con esta ya no se devuelve.',
    );
  }
}

export class DevolucionExcedeLoDevolvible extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_excede_lo_devolvible';

  constructor(maximo: number, porOtraOrden = false) {
    const cuanto = `Solo se pueden devolver Q${deCentavos(Math.max(0, maximo))}`;
    super(
      porOtraOrden
        ? `${cuanto}: otra orden de embargo, o una de no pagar, podía alcanzar lo demás cuando se retuvo, y sigue ` +
            'retenido aunque las órdenes estén levantadas o terminadas. Todavía no se puede devolver desde aquí: pida ' +
            'instrucciones al juzgado en cada expediente.'
        : `${cuanto}: lo demás está comprometido o no se puede.`,
    );
  }
}

export class DevolucionConFechaAnterior extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_con_fecha_anterior';

  constructor(desde: string) {
    super(
      `Esta devolución se puede registrar o pagar con fecha del ${desde.split('-').reverse().join('/')} en adelante: ` +
        'no puede ser anterior a lo que devuelve ni al día en que se autorizó. Si ese día no ha llegado, espérelo.',
    );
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

export class DevolucionEnUnSoloPago extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_en_un_solo_pago';

  constructor(montoCentavos: number) {
    super(`Lo autorizado se devuelve completo, en un solo pago de Q${deCentavos(montoCentavos)}.`);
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
    super(
      'Para terminar un embargo, registre y elija la resolución del juzgado que manda dejar de retener. No basta lo que digan el trabajador o el acreedor, ni que la deuda parezca pagada. Si la orden se registró por error, use la opción de error de registro.',
    );
  }
}

/** Nombrar una orden no la levanta: solo la termina una resolución registrada en ella. */
export class ResolucionDeOtraOrden extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_de_otra_orden';

  constructor() {
    super(
      'Esta resolución está registrada en otra orden. Si también manda dejar de retener por esta, regístrela aquí; puede repetir el número.',
    );
  }
}

export class AutorizadorConContrasenaPuesta extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizador_con_contrasena_puesta';

  constructor() {
    super('Todavía usa la contraseña que otra persona le puso. Cámbiela y vuelva a autorizar.');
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

export class SinNadaDeMasQueDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_nada_de_mas_que_devolver';

  constructor() {
    super('No hay nada retenido de más que hoy se pueda devolver por esa causa.');
  }
}
