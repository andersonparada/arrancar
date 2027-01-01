import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la orden no cumple sus reglas. */
export class OrdenInvalida extends DatoInvalido {
  readonly codigo = 'orden_invalida';
}

/** El estado de la orden no deja hacer lo que se pide. */
export class OrdenNoEditable extends ReglaDeNegocioInfringida {
  readonly codigo = 'orden_no_editable';
}
