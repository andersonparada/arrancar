import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El movimiento no admite decir de quién es: tiene origen, es de una transferencia o de la carga inicial, o ya no está vigente. */
export class TerceroNoAsignable extends ReglaDeNegocioInfringida {
  readonly codigo = 'tercero_no_asignable';

  constructor() {
    super('A este movimiento no se le puede indicar de quién es: solo a una nota o un cheque sueltos y vigentes.');
  }
}

export class TerceroInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'tercero_inactivo';

  constructor() {
    super('Esa persona o empresa está inactiva: reactívela o elija otra.');
  }
}
