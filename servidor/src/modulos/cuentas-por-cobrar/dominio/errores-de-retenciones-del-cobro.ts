import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un recibo sin dinero no se queda vacío: la última retención no se quita, se anula el recibo. */
export class UltimaRetencionDeSuRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'ultima_retencion_de_su_recibo';

  constructor() {
    super('Es la única retención de un recibo sin dinero: anule el recibo.');
  }
}

export class RetencionNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_no_vigente';

  constructor() {
    super('Esta retención ya no está aplicada.');
  }
}
