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

/**
 * La fila `liquidacion` del auxiliar (saldo menos deterioro) no es igual, en centavos, a lo que el cierre manda a Inventarios:
 * auxiliar y mayor quedarían descuadrados sin aviso, así que no se cierra.
 */
export class CierreSinCuadrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'cierre_sin_cuadrar';

  constructor(detalles: { saldoCentavos: number; mandadoAInventariosCentavos: number; deterioroCentavos: number }) {
    super('El cierre no cuadra con el auxiliar de costos del ciclo; revise los costos antes de cerrar.', detalles);
  }
}
