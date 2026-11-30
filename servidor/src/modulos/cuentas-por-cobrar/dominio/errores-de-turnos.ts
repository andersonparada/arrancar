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

/** Abrir a nombre de otra persona exige que ella acepte con su credencial (§4.8). */
export class AutorizacionRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_requerida';

  constructor() {
    super('Abrir el turno a nombre de otra persona exige que ella acepte con su usuario y contraseña.');
  }
}

/** La autorización no existe, no es de esta operación, ya se usó o venció. */
export class AutorizacionInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_invalida';

  constructor() {
    super('La autorización no es válida para esta operación, ya se usó o venció: pídala de nuevo.');
  }
}
