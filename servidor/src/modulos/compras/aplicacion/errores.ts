import { OperacionOcupada } from '../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Alguien la cambió después de que se abrió: hay que leerla otra vez (HTTP 409). */
export class OrdenCambiada extends OperacionOcupada {
  override readonly codigo = 'orden_cambiada';

  constructor() {
    super('La orden cambió desde que la abrió: vuelva a abrirla y revise antes de guardar.');
  }
}

/** Al proveedor solo se le manda lo que está en firme. */
export class OrdenSinEnviar extends ReglaDeNegocioInfringida {
  readonly codigo = 'orden_sin_enviar';

  constructor() {
    super('Solo se comparte una orden vigente: pulse «Enviar» primero.');
  }
}

/** La misma clave de envío ya guardó un recibo distinto (HTTP 409). */
export class RecepcionYaGuardadaConOtrosDatos extends OperacionOcupada {
  override readonly codigo = 'recepcion_ya_guardada';

  constructor() {
    super('Este recibo ya se guardó con otros datos. Revíselo antes de anotarlo de nuevo.');
  }
}
