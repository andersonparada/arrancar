import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class AsuetosCambiadosDesdeElCalculo extends ReglaDeNegocioInfringida {
  readonly codigo = 'asuetos_cambiados_desde_el_calculo';

  constructor() {
    super(
      'Un asueto de la empresa de este período se registró o cambió después de calcular, o la planilla se calculó antes de que se pagaran: calcule de nuevo antes de aprobar.',
    );
  }
}

const fechasEscritas = (fechas: readonly string[]): string =>
  fechas.map((fecha) => fecha.split('-').reverse().join('/')).join(', ');

export class MotivoDeAsuetoPorVenirRequerido extends ReglaDeNegocioInfringida {
  readonly codigo = 'motivo_de_asueto_por_venir_requerido';

  constructor(fechas: readonly string[]) {
    super(`Escriba el motivo para pagar el asueto del ${fechasEscritas(fechas)}, que todavía no llega.`);
  }
}

export class AsuetoPorVenirEnLaPlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'asueto_por_venir_en_la_planilla';

  constructor(fechas: readonly string[]) {
    super(
      `La planilla paga el asueto del ${fechasEscritas(fechas)}, que todavía no llega, y la empresa no deja aprobarla así. ` +
        'Apruébela cuando llegue la fecha, o cambie ese ajuste en la configuración.',
    );
  }
}
