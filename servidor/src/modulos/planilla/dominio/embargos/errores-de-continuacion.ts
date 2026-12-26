import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class ContinuacionInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'continuacion_invalida';

  constructor(mensaje = 'Primero termine la orden anterior con la resolución que la cambió.') {
    super(mensaje);
  }
}

export class RecepcionDeCadena extends ReglaDeNegocioInfringida {
  readonly codigo = 'recepcion_de_cadena';

  constructor() {
    super('Esta orden continúa a otra, o la continúan: la fecha en que se recibió no se corrige. Consulte a soporte.');
  }
}
