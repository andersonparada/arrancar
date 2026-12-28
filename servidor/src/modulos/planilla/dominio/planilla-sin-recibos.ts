import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const NADA_QUE_COMPLEMENTAR = 'Esta complementaria no tiene nada que pagar: anote lo que falte o descártela.';
const NADIE_A_QUIEN_CALCULAR =
  'No hay a quién calcularle la planilla: nadie tiene relación laboral o novedades pendientes en el período.';

/** Calcular no encontró a nadie: ningún trabajador con relación en el período, o ninguna novedad pendiente. */
export class PlanillaSinRecibos extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_sin_recibos';

  constructor(complementaria = false) {
    super(complementaria ? NADA_QUE_COMPLEMENTAR : NADIE_A_QUIEN_CALCULAR);
  }
}
