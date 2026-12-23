import { RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** La clave ya se usó con otro contenido: responder lo de antes perdería el último cambio. */
export class ClaveConOtroContenido extends RecursoDuplicado {
  override readonly codigo = 'clave_con_otro_contenido';

  constructor() {
    super('Esto ya se había guardado antes de su último cambio. Abra el día y compare.');
  }
}
