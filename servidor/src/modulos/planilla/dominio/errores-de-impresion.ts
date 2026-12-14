import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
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
