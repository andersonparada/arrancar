import { RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

export class ClaveDeCapturaRepetida extends RecursoDuplicado {
  override readonly codigo = 'clave_de_captura_repetida';

  constructor() {
    super('Eso ya se anotó con otros datos. Revise la lista de lotes antes de anotarlo de nuevo.');
  }
}
