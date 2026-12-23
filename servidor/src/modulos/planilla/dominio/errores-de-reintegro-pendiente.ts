import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Con un reintegro por pagar el saldo no es el definitivo: no se anula, y un anticipo o una deuda no se termina. */
export class ReintegroPorPagarPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_por_pagar';

  constructor() {
    super('Hay un reintegro por pagar de este descuento: páguelo primero, o anúlelo si se registró por error.');
  }
}

/** El finiquito no se aprueba con un reintegro por pagar de un descuento vigente de esa relación (§37.29, 3). */
export class FiniquitoConReintegroPorPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_con_reintegro_por_pagar';

  constructor(nombres: readonly string[] = []) {
    const persona = nombres.length === 0 ? 'una persona de este finiquito' : nombres.join(' y ');
    super(
      `La empresa le debe un reintegro a ${persona}. Páguelo, o páselo a este finiquito: anúlelo y regístrelo ` +
        'enseguida con "Devolverlo con el finiquito". Después vuelva a calcular. Si hoy no puede, vuelva a calcular ' +
        'igual: esa persona quedará para otro finiquito',
    );
  }
}

/** Al calcular, todas las personas quedaron fuera y al menos una por un reintegro por pagar. */
export class FiniquitoSinNadiePorReintegros extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_con_reintegro_por_pagar';

  constructor(mensaje: string, trabajadores: readonly string[]) {
    super(mensaje, { trabajadores });
  }
}
