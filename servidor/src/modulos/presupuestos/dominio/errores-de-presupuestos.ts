import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del presupuesto, de un renglón o de un cambio no cumple sus reglas. */
export class PresupuestoInvalido extends DatoInvalido {
  readonly codigo = 'presupuesto_invalido';
}

/** Solo un borrador se edita o se elimina; lo aprobado cambia con ampliaciones, reducciones y traslados. */
export class PresupuestoNoEditable extends ReglaDeNegocioInfringida {
  readonly codigo = 'presupuesto_no_editable';

  constructor() {
    super('El presupuesto ya está aprobado: cámbielo con una ampliación, una reducción o un traslado.');
  }
}

export class CambioDePresupuestoRechazado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cambio_de_presupuesto_rechazado';
}
