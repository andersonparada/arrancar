import { AccesoDenegado, RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Alguien más ya la aprobó, la rechazó o la canceló mientras se miraba (HTTP 409). */
export class SolicitudYaResuelta extends RecursoEnUso {
  override readonly codigo = 'solicitud_ya_resuelta';

  constructor() {
    super('La solicitud ya fue resuelta: actualice la bandeja.');
  }
}

/** Quien pidió el pago no lo aprueba, ni con todos los permisos (A-9). */
export class AprobadorEsElSolicitante extends AccesoDenegado {
  override readonly codigo = 'aprobador_es_el_solicitante';

  constructor() {
    super('Usted pidió este pago: lo aprueba otra persona.');
  }
}

/** Soporte entra a cualquier empresa pero no decide pagos de ella (A-7). */
export class SuperaccesoNoAprueba extends AccesoDenegado {
  override readonly codigo = 'superacceso_no_aprueba';

  constructor() {
    super('El usuario de soporte no aprueba pagos de la empresa.');
  }
}

/** La misma persona no aprueba dos veces la misma solicitud (HTTP 409). */
export class YaAprobada extends RecursoEnUso {
  override readonly codigo = 'ya_aprobada';

  constructor() {
    super('Usted ya aprobó esta solicitud: falta la aprobación de otra persona.');
  }
}

/** Una solicitud solo la cancela quien la pidió. */
export class SoloElSolicitanteCancela extends AccesoDenegado {
  override readonly codigo = 'solo_el_solicitante_cancela';

  constructor() {
    super('Solo quien pidió el pago puede cancelar la solicitud. Si no procede, recházela.');
  }
}

/** La chequera de la solicitud ya no tiene cheques disponibles al momento de aprobar. */
export class ChequeraSinChequesDisponibles extends ReglaDeNegocioInfringida {
  readonly codigo = 'chequera_sin_cheques_disponibles';

  constructor() {
    super('La chequera de la solicitud ya no tiene cheques disponibles: rechace la solicitud y pida otra.');
  }
}
