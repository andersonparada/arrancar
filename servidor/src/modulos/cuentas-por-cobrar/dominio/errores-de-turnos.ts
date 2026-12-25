import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del turno no cumple sus reglas. */
export class TurnoInvalido extends DatoInvalido {
  readonly codigo = 'turno_invalido';
}

/** Una caja tiene a lo sumo un turno abierto. */
export class TurnoYaAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_ya_abierto';

  constructor() {
    super('La caja ya tiene un turno abierto.');
  }
}

/** La caja directa no tiene turnos: se vende en ella sin abrir nada (§24.3). */
export class CajaSinTurnos extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_sin_turnos';

  constructor() {
    super('La caja «Venta directa» no tiene turnos.');
  }
}

/** Quien responde por el arqueo debe tener acceso a la caja (nadie carga un faltante sobre quien no la usa). */
export class ResponsableSinAccesoALaCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'responsable_sin_acceso';

  constructor() {
    super('El responsable no tiene acceso a esa caja.');
  }
}

export const ACEPTACION_DEL_RESPONSABLE =
  'Abrir el turno a nombre de otra persona exige que ella acepte con su usuario y contraseña.';

/** Lo que solo sigue con la credencial de otra persona (§4.8); abrir un turno a su nombre trae su propio texto. */
export class AutorizacionRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_requerida';

  constructor(
    mensaje = 'Esta operación la autoriza otra persona con permiso, con su usuario y contraseña. Si usted es la única con ese permiso, escriba los suyos.',
  ) {
    super(mensaje);
  }
}

/** La autorización no existe, no es de esta operación, ya se usó o venció. */
export class AutorizacionInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_invalida';

  /** Con `accion`, la pantalla sabe cuál descartar y volver a pedir. */
  constructor(accion?: string) {
    super(
      'La autorización no es válida para esta operación, ya se usó o venció: pídala de nuevo.',
      accion ? { accion } : undefined,
    );
  }
}

/** Toda venta y todo movimiento de efectivo caen en un turno abierto; después del cierre el turno no recibe nada. */
export class TurnoNoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_no_abierto';

  constructor() {
    super('El turno no está abierto.');
  }
}

/** Solo se reabre un turno cerrado. */
export class TurnoNoEstaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_no_esta_cerrado';

  constructor() {
    super('El turno no está cerrado.');
  }
}

/** Cerrar el turno exige un arqueo de cierre vigente. */
export class TurnoConArqueoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_con_arqueo_pendiente';

  constructor() {
    super('Para cerrar el turno haga primero el arqueo de cierre.');
  }
}

/** Solo se reabre el último turno de la caja: lo posterior ya se apoya en él. */
export class SoloSeReabreElUltimoTurno extends ReglaDeNegocioInfringida {
  readonly codigo = 'solo_se_reabre_el_ultimo_turno';

  constructor() {
    super('Solo se puede reabrir el último turno de la caja.');
  }
}

/** Reabrir y anular dicen por qué: queda en la auditoría. */
export class MotivoObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_obligatorio';

  constructor() {
    super('Escriba el motivo.', { campo: 'motivo' });
  }
}
