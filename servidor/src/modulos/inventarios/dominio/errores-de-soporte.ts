import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Solo se completa el soporte de un faltante aprobado que quedó sin él. */
export class SoporteNoCompletable extends ReglaDeNegocioInfringida {
  readonly codigo = 'soporte_no_completable';

  constructor() {
    super('Solo se puede completar el soporte, con su número y su archivo, de un faltante aprobado que quedó sin él.');
  }
}
