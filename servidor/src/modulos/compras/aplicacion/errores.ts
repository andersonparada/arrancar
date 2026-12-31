import { OperacionOcupada } from '../../core/compartido/aplicacion/errores.js';

/** Alguien la cambió después de que se abrió: hay que leerla otra vez (HTTP 409). */
export class OrdenCambiada extends OperacionOcupada {
  override readonly codigo = 'orden_cambiada';

  constructor() {
    super('La orden cambió desde que la abrió: vuelva a abrirla y revise antes de guardar.');
  }
}
