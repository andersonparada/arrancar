import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class AsuetosCambiadosDesdeElCalculo extends ReglaDeNegocioInfringida {
  readonly codigo = 'asuetos_cambiados_desde_el_calculo';

  constructor() {
    super(
      'Un asueto de la empresa de este período se registró o cambió después de calcular, o la planilla se calculó antes de que se pagaran: calcule de nuevo antes de aprobar.',
    );
  }
}
