import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** La superficie escrita no es una cifra válida o no se puede convertir a metros cuadrados. */
export class SuperficieInvalida extends DatoInvalido {
  readonly codigo: string = 'superficie_invalida';
}

/** La unidad es la cuerda y faltan las varas por lado, o se dieron en otra unidad. */
export class UnidadSinVarasDeCuerda extends DatoInvalido {
  readonly codigo = 'unidad_sin_varas_de_cuerda';

  constructor() {
    super('Una superficie en cuerdas necesita las varas por lado de la cuerda; en otra unidad no se escriben.');
  }
}
