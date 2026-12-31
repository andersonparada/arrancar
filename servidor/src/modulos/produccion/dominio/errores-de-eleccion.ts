import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Falta decir qué lleva algo que se elige al vender. */
export class EleccionIncompleta extends DatoInvalido {
  readonly codigo = 'eleccion_incompleta';

  constructor(producto: string, renglon: string, veces: string) {
    super(`«${producto}»: elija ${veces} de «${renglon}».`);
  }
}

export class EleccionNoPermitida extends DatoInvalido {
  readonly codigo = 'eleccion_no_permitida';

  constructor(producto: string) {
    super(
      `«${producto}»: la receta no permite eso. Si la receta cambió, recargue la pantalla y vuelva a elegir; ` +
        'con una fecha anterior rige la receta que había ese día.',
    );
  }
}

/** Se quitó tanto que no queda nada que descargar (o la cantidad es ínfima). */
export class PreparacionSinIngredientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'preparacion_sin_ingredientes';

  constructor(producto: string) {
    super(`«${producto}»: no queda ningún ingrediente por descargar. Quite menos cosas o revise la cantidad.`);
  }
}
