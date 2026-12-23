import '../../core/contratos/planilla.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';

type DatosDeAnticipoPagado = EventosDominio['planilla.anticipo_pagado'];
type DatosDeAnticipoAnulado = EventosDominio['planilla.anticipo_anulado'];

/** Se pagó un anticipo de salario. Se publica dentro de la transacción del pago. */
export class AnticipoPagado extends EventoDominio<DatosDeAnticipoPagado> {
  readonly nombre = 'planilla.anticipo_pagado';

  constructor(datos: DatosDeAnticipoPagado) {
    super(datos);
  }
}

/** Se anuló un anticipo de salario. */
export class AnticipoAnulado extends EventoDominio<DatosDeAnticipoAnulado> {
  readonly nombre = 'planilla.anticipo_anulado';

  constructor(datos: DatosDeAnticipoAnulado) {
    super(datos);
  }
}

/** El trabajador abonó a un anticipo o a una deuda con el patrono (PL-8d). */
export class AbonoRegistradoEnPlanilla extends EventoDominio<EventosDominio['planilla.abono_registrado']> {
  readonly nombre = 'planilla.abono_registrado';

  constructor(datos: EventosDominio['planilla.abono_registrado']) {
    super(datos);
  }
}

/** Se anuló un abono. */
export class AbonoAnuladoEnPlanilla extends EventoDominio<EventosDominio['planilla.abono_anulado']> {
  readonly nombre = 'planilla.abono_anulado';

  constructor(datos: EventosDominio['planilla.abono_anulado']) {
    super(datos);
  }
}

/** Se le devolvió al trabajador lo que se le descontó de más (PL-8d). */
export class ReintegroRegistradoEnPlanilla extends EventoDominio<EventosDominio['planilla.reintegro_registrado']> {
  readonly nombre = 'planilla.reintegro_registrado';

  constructor(datos: EventosDominio['planilla.reintegro_registrado']) {
    super(datos);
  }
}

/** Se anuló un reintegro. */
export class ReintegroAnuladoEnPlanilla extends EventoDominio<EventosDominio['planilla.reintegro_anulado']> {
  readonly nombre = 'planilla.reintegro_anulado';

  constructor(datos: EventosDominio['planilla.reintegro_anulado']) {
    super(datos);
  }
}

/** Se condonó un anticipo o una deuda con el patrono: la única fuente de toda condonación (A1). */
export class CondonacionRegistradaEnPlanilla extends EventoDominio<EventosDominio['planilla.condonacion_registrada']> {
  readonly nombre = 'planilla.condonacion_registrada';

  constructor(datos: EventosDominio['planilla.condonacion_registrada']) {
    super(datos);
  }
}

/** Se anuló una condonación que había quedado pendiente en Contabilidad (PL-8g). */
export class CondonacionAnuladaEnPlanilla extends EventoDominio<EventosDominio['planilla.condonacion_anulada']> {
  readonly nombre = 'planilla.condonacion_anulada';

  constructor(datos: EventosDominio['planilla.condonacion_anulada']) {
    super(datos);
  }
}

/** Se le cargó al trabajador una deuda por daños (PL-8d, A2). */
export class DeudaPorDanosRegistradaEnPlanilla extends EventoDominio<EventosDominio['planilla.deuda_registrada']> {
  readonly nombre = 'planilla.deuda_registrada';

  constructor(datos: EventosDominio['planilla.deuda_registrada']) {
    super(datos);
  }
}

/** Se anuló por error de registro una deuda por daños: sus partidas se reversan. */
export class DeudaPorDanosAnuladaEnPlanilla extends EventoDominio<EventosDominio['planilla.deuda_anulada']> {
  readonly nombre = 'planilla.deuda_anulada';

  constructor(datos: EventosDominio['planilla.deuda_anulada']) {
    super(datos);
  }
}
