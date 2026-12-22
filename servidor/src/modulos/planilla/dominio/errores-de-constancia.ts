import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Falta la constancia de una deuda con el patrono, o no es la que pide su subtipo (CT arts. 61, 62 y 99). */
export class ConstanciaObligatoria extends DatoInvalido {
  readonly codigo = 'constancia_obligatoria';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** Un daño solo se descuenta con la aceptación escrita del trabajador o una sentencia (CT art. 61). */
export class DanosSinAceptacionNiSentencia extends DatoInvalido {
  readonly codigo = 'danos_sin_aceptacion_ni_sentencia';

  constructor() {
    super(
      'Un descuento por daños solo procede con la aceptación escrita del trabajador o con una sentencia (CT art. 61). Indíquela como constancia.',
      { campo: 'constanciaTipo' },
    );
  }
}

/** La deuda por daños no se cobra en menos planillas que el mínimo sin que la persona lo pida por escrito (CT art. 99). */
export class DanosEnMenosPlanillas extends DatoInvalido {
  readonly codigo = 'danos_en_menos_planillas_del_minimo';

  /** @param cuotaMaxima en texto de dinero; `null` si se pidió un porcentaje, que no se puede medir contra el monto. */
  constructor(periodos: number, cuotaMaxima: string | null) {
    const inicio = `Una deuda por daños se descuenta en al menos ${periodos} planillas`;
    super(
      cuotaMaxima === null
        ? `${inicio}: elija una cuota fija o marque que la persona pidió por escrito pagar en menos planillas.`
        : `${inicio}: la cuota puede ser de hasta Q${cuotaMaxima}. Para descontarla en menos, la persona debe pedirlo por escrito.`,
      { campo: cuotaMaxima === null ? 'porcentaje' : 'cuota' },
    );
  }
}
