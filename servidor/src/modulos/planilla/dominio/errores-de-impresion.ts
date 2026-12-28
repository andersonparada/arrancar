import { DemasiadasSolicitudes, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { EstadoDePlanilla } from './datos-de-planilla.js';

/** La planilla está en un estado en que sus recibos no se imprimen (anulada, o sin aprobar si la empresa lo exige). */
export class PlanillaNoImprimible extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_no_imprimible';

  constructor(estado: EstadoDePlanilla) {
    super(
      estado === 'anulada'
        ? 'La planilla está anulada: sus recibos ya no valen y no se imprimen.'
        : 'La empresa solo imprime los recibos de planillas aprobadas: apruebe la planilla primero.',
    );
  }
}

/** Se pidieron más recibos de los que caben en un PDF; se piden por trabajador o se sube el tope en la configuración. */
export class DemasiadosRecibosParaElPdf extends ReglaDeNegocioInfringida {
  readonly codigo = 'demasiados_recibos_para_el_pdf';

  constructor(cantidad: number, maximo: number) {
    super(
      `La planilla tiene ${cantidad} recibos y el PDF admite hasta ${maximo}: pida los recibos de un trabajador o suba el tope en la configuración.`,
    );
  }
}

/** Ya hay demasiados PDF de recibos esperando turno en el servidor (HTTP 429); se pide de nuevo en unos segundos. */
export class ColaDeRecibosLlena extends DemasiadasSolicitudes {
  readonly codigo = 'cola_de_recibos_llena';
  override readonly reintentarEnSegundos = 15;

  constructor() {
    super('El servidor está generando muchos recibos a la vez. Intente de nuevo en unos segundos.');
  }
}

/** La constancia de liquidación es del finiquito: las demás planillas imprimen recibos de pago. */
export class ConstanciaSoloDeFiniquito extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_solo_de_finiquito';

  constructor() {
    super('La constancia de liquidación solo existe en las planillas de finiquito: imprima los recibos de pago.');
  }
}

/** El certificado de trabajo (CT art. 87) se da al terminar la relación: una relación vigente aún no lo tiene. */
export class CertificadoDeRelacionVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'certificado_de_relacion_vigente';

  constructor() {
    super('La relación laboral sigue vigente: el certificado de trabajo se da cuando termina.');
  }
}

/** La constancia de vacaciones sale de una planilla de vacaciones; la de un goce suelto se pide por el goce. */
export class ConstanciaSoloDeVacaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_solo_de_vacaciones';

  constructor() {
    super(
      'Las constancias de vacaciones se imprimen desde una planilla de vacaciones o desde la ficha del trabajador.',
    );
  }
}

/** Una planilla de vacaciones sin recibos todavía no tiene a quién darle constancia. */
export class PlanillaSinGoces extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_sin_goces';

  constructor() {
    super('La planilla todavía no tiene vacaciones calculadas: calcúlela y vuelva a imprimir.');
  }
}
