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
 * es un error interno, así que no se cierra. No lleva montos (CWE-209): quien ve costos revisa las cifras en la propuesta
 * o en la consulta del cierre.
 */
export class CierreSinCuadrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'cierre_sin_cuadrar';

  constructor(cicloId: string) {
    super('El cierre no cuadra por una diferencia interna. No se guardó nada; avise a soporte.', { cicloId });
  }
}
