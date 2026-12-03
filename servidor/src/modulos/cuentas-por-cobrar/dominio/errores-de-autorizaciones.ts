import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una autorización que se niega aunque la credencial sea buena: deja rastro de «rechazada» en la auditoría. */
export abstract class AutorizacionRechazada extends ReglaDeNegocioInfringida {}

/** Quien autoriza no tiene el permiso de la acción. */
export class AutorizadorSinPermiso extends AutorizacionRechazada {
  readonly codigo = 'autorizador_sin_permiso';

  constructor() {
    super('Esa persona no tiene permiso para autorizar esta operación.');
  }
}

/** Quien autoriza no trabaja en la empresa o no usa la caja. */
export class AutorizadorSinAccesoALaCaja extends AutorizacionRechazada {
  readonly codigo = 'autorizador_sin_acceso';

  constructor() {
    super('Esa persona no trabaja con esta caja.');
  }
}

/** Nadie anula lo suyo si existe otra persona que puede hacerlo (VJ-P12). */
export class AutoanulacionNoPermitida extends AutorizacionRechazada {
  readonly codigo = 'autoanulacion_no_permitida';

  constructor() {
    super('Otra persona con permiso debe autorizar la anulación: no se puede autorizar la propia.');
  }
}

/** Hay otra persona que puede autorizar, o la acción nunca se autoaprueba. */
export class AutoaprobacionNoPermitida extends AutorizacionRechazada {
  readonly codigo = 'autoaprobacion_no_permitida';

  constructor() {
    super('Debe autorizarla otra persona con permiso.');
  }
}

/** Se le quitó el acceso a otra persona con el permiso hace poco: nadie queda «solo» para autoaprobarse (VU-P8). */
export class AutoaprobacionBloqueada extends AutorizacionRechazada {
  readonly codigo = 'autoaprobacion_bloqueada';

  constructor(dias: number) {
    super(`No puede autoaprobarse: en los últimos ${dias} días se quitó el acceso a otra persona con ese permiso.`);
  }
}

/** Falta lo que liga la autorización a la operación (el hash o el fondo del turno). */
export class OperacionDeAutorizacionIncompleta extends DatoInvalido {
  readonly codigo = 'autorizacion_incompleta';

  constructor() {
    super('Falta el dato que liga la autorización a la operación.');
  }
}
