import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El promedio de las comisiones es provisional: falta historia (DET-5B). */
export class MotivoDeComisionRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_comision_requerido';

  constructor(nombres: readonly string[]) {
    super(
      `Hay comisiones por confirmar de ${nombres.join(' y ')} (falta historia para su promedio o hay pocos días anotados): escriba por qué aprueba así (de 10 a 300 caracteres).`,
      { campo: 'motivoComision' },
    );
  }
}

/** Solo comisión sin historia: no se aprueba hasta declarar el promedio; el mínimo no lo sustituye (DET-5B). */
export class SinPromedioDeComision extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_promedio_de_comision';

  constructor(nombres: readonly string[]) {
    super(
      `No hay comisiones anteriores para promediar a ${nombres.join(' y ')}: escriba su promedio por día en sus saldos iniciales y vuelva a calcular. ` +
        'Si ingresó hace poco y no tiene ninguna planilla aprobada, también puede aprobar antes su planilla ordinaria y volver a calcular.',
    );
  }
}

/** Otra planilla aprobó el asueto de la comisión después de calcular esta: se pagaría dos veces (PL-COM-d). */
export class AsuetoDeComisionPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'asueto_de_comision_por_recalcular';

  constructor(nombres: readonly string[]) {
    super(
      `Otra planilla ya pagó el asueto de la comisión de ${nombres.join(' y ')} después de calcular esta: vuelva a calcularla.`,
    );
  }
}
