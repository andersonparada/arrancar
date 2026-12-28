import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { PrestacionAnual } from './periodo-de-prestacion.js';

/** Lo que otra planilla pudo haber restado ya: un aguinaldo, un Bono 14 o un goce de vacaciones. */
export type LoRestado = PrestacionAnual | 'vacaciones';

const NOMBRE_DE_LA_PRESTACION: Record<LoRestado, string> = {
  aguinaldo: 'el aguinaldo',
  bono_14: 'el Bono 14',
  vacaciones: 'el goce de vacaciones',
};

/** Lo pagado de la cadena de la persona cambió entre calcular y aprobar. */
export class PrestacionPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'prestacion_por_recalcular';

  constructor(nombres: readonly string[]) {
    super(
      `Lo ya pagado de aguinaldo o Bono 14 de ${nombres.join(', ')} cambió después de calcular: vuelva a calcular la planilla antes de aprobarla.`,
    );
  }
}

/** Se registró o anuló un goce entre calcular y aprobar el finiquito. */
export class VacacionesPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'vacaciones_por_recalcular';

  constructor(nombres: readonly string[]) {
    super(
      `Los goces de vacaciones de ${nombres.join(', ')} cambiaron después de calcular: vuelva a calcular la planilla antes de aprobarla.`,
    );
  }
}

/** Lo pagado de una prestación pasa de lo que corresponde: aprobar pide decir por qué. */
export class MotivoDePrestacionDeMasRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_prestacion_de_mas_requerido';

  constructor(excesos: readonly string[]) {
    super(
      `Lo pagado pasa de lo que corresponde (${excesos.join('; ')}): escriba por qué aprueba así (de 10 a 300 caracteres).`,
    );
  }
}

export interface PagoRestadoPorOtra {
  numero: number;
  tipo: string;
  nombre: string;
  prestacion: LoRestado;
}

/** Otra planilla aprobada ya descontó un pago de esta: anularla dejaría a la persona con menos de lo suyo. */
export class PagoYaRestadoPorOtraPlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_ya_restado_por_otra_planilla';

  constructor(restados: readonly PagoRestadoPorOtra[]) {
    const detalle = restados.map(
      ({ numero, tipo, nombre, prestacion }) =>
        `la planilla de ${tipo.replace('_', ' ')} n.º ${numero} ya restó ${NOMBRE_DE_LA_PRESTACION[prestacion]} de ${nombre}`,
    );
    super(`No se puede anular: ${detalle.join('; ')}. Anule primero esa planilla.`);
  }
}

/** Entre calcular y aprobar se registraron vacaciones o cambió lo ya pagado del séptimo de una semana. */
export class SeptimoPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'septimo_por_recalcular';

  constructor() {
    super(
      'Después de calcular se registraron vacaciones o cambió lo ya pagado del séptimo de una semana: vuelva a calcular la planilla antes de aprobarla.',
    );
  }
}

/** Otra planilla vigente ya restó el séptimo que esta de vacaciones pagó. */
export class SeptimoYaRestado extends ReglaDeNegocioInfringida {
  readonly codigo = 'septimo_ya_restado';

  constructor(numero: number) {
    super(
      `La planilla ${numero} ya restó el séptimo que esta planilla de vacaciones pagó: anule primero la planilla ${numero}.`,
    );
  }
}

/** Una complementaria vigente de la ordinaria completó su séptimo (goce o falta arreglada): al rehacerla se pagaría dos veces. */
export class SeptimoCompletadoEnComplementaria extends ReglaDeNegocioInfringida {
  readonly codigo = 'septimo_completado_en_complementaria';

  constructor(numero: number) {
    super(
      `La planilla complementaria ${numero} completó el séptimo de esta planilla, por vacaciones o por una falta anulada o justificada: anule primero la planilla ${numero}.`,
    );
  }
}
