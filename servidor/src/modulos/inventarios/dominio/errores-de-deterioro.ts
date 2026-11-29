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

/** La cantidad evaluada no es toda la existencia del artículo en la empresa a la fecha: lo no evaluado no vale cero. */
export class CantidadEvaluadaDistintaDeLaExistencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'cantidad_evaluada_distinta_de_la_existencia';

  constructor() {
    super('La cantidad evaluada debe ser toda la existencia del artículo en la empresa a esa fecha.');
  }
}

/** Hay deterioros vigentes en una fecha posterior: la estimación de esas fechas quedaría sin revisar. */
export class DeterioroPosteriorVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'deterioro_posterior_vigente';

  constructor() {
    super(
      'El artículo tiene deterioros vigentes en una fecha posterior: anúlelos primero o trabaje con la última fecha.',
    );
  }
}

/** El deterioro usa el valor del kardex de toda la empresa: exige ver todas las bodegas y los costos (INV-A7). */
export class DeterioroSinVisionCompleta extends ReglaDeNegocioInfringida {
  readonly codigo = 'deterioro_sin_vision_completa';

  constructor() {
    super('Para registrar o anular un deterioro necesita ver todas las bodegas de la empresa y sus costos.');
  }
}
