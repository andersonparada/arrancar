import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un embargo notificado después del fin de la relación cuando el finiquito ya se pagó: no hay qué retener. */
export class EmbargoActivoEnTerminacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'embargo_activo_en_terminacion';

  constructor() {
    super('El finiquito ya se pagó; no hay qué retener. Informe al juzgado la terminación de la relación.');
  }
}

/** La fecha de notificación de un embargo es la de la orden: no puede ser posterior a hoy. */
export class EmbargoConFechaFutura extends DatoInvalido {
  readonly codigo = 'embargo_con_fecha_futura';

  constructor() {
    super('La fecha en que la empresa recibió la orden no puede ser posterior a hoy.', { campo: 'fechaDeInicio' });
  }
}
