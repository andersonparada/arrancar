import { OperacionOcupada } from '../../core/compartido/aplicacion/errores.js';

/** Hay operaciones en curso que usan las funciones de la empresa y no soltaron a tiempo el candado (HTTP 409). */
export class FuncionesOcupadas extends OperacionOcupada {
  override readonly codigo: string = 'funciones_ocupadas';

  constructor() {
    super('Hay operaciones en curso; intente de nuevo.');
  }
}
