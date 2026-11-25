import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El deterioro dejaría la estimación del artículo por encima de su valor en el kardex a la fecha. */
export class DeterioroMayorQueElValor extends ReglaDeNegocioInfringida {
  readonly codigo = 'deterioro_mayor_que_el_valor';

  constructor(maximoCentavos: bigint) {
    super('La estimación de deterioro no puede pasar del valor del artículo en el kardex a esa fecha.', {
      maximoCentavos: Number(maximoCentavos),
    });
  }
}

/** La reversión pasa de la estimación vigente del artículo (o anular un deterioro la dejaría negativa). */
export class ReversionMayorQueLaEstimacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'reversion_mayor_que_la_estimacion';

  constructor(maximoCentavos: bigint) {
    super('No se puede revertir más de la estimación de deterioro vigente del artículo.', {
      maximoCentavos: Number(maximoCentavos),
    });
  }
}
