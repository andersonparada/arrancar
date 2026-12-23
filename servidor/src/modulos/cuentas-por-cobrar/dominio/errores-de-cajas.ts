import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la caja no cumple sus reglas. */
export class CajaInvalida extends DatoInvalido {
  readonly codigo = 'caja_invalida';
}

/** La caja directa es de sistema: no cambia de nombre, no se inactiva y no se elimina (§24.3). */
export class CajaDirectaIntocable extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_directa_intocable';

  constructor() {
    super('La caja «Venta directa» es de sistema: no cambia de nombre, no se inactiva y no se elimina.');
  }
}

/** No se inactiva una caja mientras tenga un turno abierto. */
export class CajaConTurnoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_con_turno_abierto';

  constructor() {
    super('La caja tiene un turno abierto: ciérrelo antes de inactivarla.');
  }
}

/** Una caja inactiva no abre turnos. */
export class CajaInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_inactiva';

  constructor() {
    super('La caja está inactiva: reactívela para abrir un turno.');
  }
}
