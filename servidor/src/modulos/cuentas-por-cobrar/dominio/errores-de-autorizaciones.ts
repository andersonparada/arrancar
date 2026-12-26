import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { mensajeDeBloqueo, type Bloqueo } from './textos-de-quien-autoriza.js';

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

  constructor(mensaje = 'Otra persona con permiso debe autorizar la anulación: no se puede autorizar la propia.') {
    super(mensaje);
  }
}

/** Hay otra persona que puede autorizar, o la acción nunca se autoaprueba. */
export class AutoaprobacionNoPermitida extends AutorizacionRechazada {
  readonly codigo = 'autoaprobacion_no_permitida';

  constructor(mensaje = 'Debe autorizarla otra persona con permiso.') {
    super(mensaje);
  }
}

/** Se le quitó el acceso a otra persona con el permiso hace poco: nadie queda «solo» para autoaprobarse (VU-P8). */
export class AutoaprobacionBloqueada extends AutorizacionRechazada {
  readonly codigo = 'autoaprobacion_bloqueada';

  constructor(bloqueo: Bloqueo) {
    super(mensajeDeBloqueo(bloqueo));
  }
}

/** Falta lo que liga la autorización a la operación (el hash o el fondo del turno). */
export class OperacionDeAutorizacionIncompleta extends DatoInvalido {
  readonly codigo = 'autorizacion_incompleta';

  constructor() {
    super('Falta el dato que liga la autorización a la operación.');
  }
}

/** Quien autoriza cobró el dinero que se quiere devolver. */
export class AutorizadorCobroElDinero extends AutorizacionRechazada {
  readonly codigo = 'autorizador_cobro_el_dinero';

  constructor() {
    super(
      'Esa persona recibió este dinero y no puede autorizar su devolución. Que la registre con su usuario y la autorice usted.',
    );
  }
}

/** Quien autoriza usa una contraseña que le puso otra persona (§24.10-Z.2). */
export class AutorizadorConContrasenaPuesta extends AutorizacionRechazada {
  readonly codigo = 'autorizador_con_contrasena_puesta';

  constructor() {
    super(
      'Esa persona todavía usa la contraseña que le pusieron. Debe entrar con su usuario y cambiarla antes de autorizar.',
    );
  }
}
