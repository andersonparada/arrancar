import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';

export class ImpresionNoEncontrada extends RecursoNoEncontrado {
  constructor() {
    super('La impresión');
  }
}
