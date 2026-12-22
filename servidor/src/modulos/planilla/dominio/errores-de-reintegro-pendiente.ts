import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Con un reintegro por pagar el saldo no es el definitivo: no se anula, y un anticipo o una deuda no se termina. */
export class ReintegroPorPagarPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_por_pagar';

  constructor() {
    super('Hay un reintegro por pagar de este descuento: páguelo primero, o anúlelo si se registró por error.');
  }
}

/** El finiquito no se aprueba con un reintegro por pagar de un descuento vigente de esa relación (§37.23, punto 3). */
export class FiniquitoConReintegroPorPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_con_reintegro_por_pagar';

  constructor(nombres: readonly string[] = []) {
    const persona = nombres.length === 0 ? 'una persona de este finiquito' : nombres.join(' y ');
    super(
      `La empresa le debe un reintegro a ${persona}. Páguelo o páselo a este finiquito (anule el reintegro por pagar y ` +
        'regístrelo de nuevo para la planilla). Anúlelo solo si se registró por error.',
    );
  }
}
