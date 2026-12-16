import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * El costo de los subproductos o lo anulado pasa del costo del ciclo: el costo conjunto quedaría negativo, o lo repartido
 * y el deterioro no sumarían el saldo (NIIF para las Pymes 13.10: el costo conjunto no se recorta en silencio).
 */
export class CostoConjuntoNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'costo_conjunto_no_cuadra';

  constructor() {
    super('El costo de los subproductos o lo anulado pasa del costo del ciclo; revíselo antes de cerrar.');
  }
}
