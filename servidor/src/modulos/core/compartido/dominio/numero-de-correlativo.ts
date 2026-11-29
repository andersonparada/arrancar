import { DatoInvalido, ReglaDeNegocioInfringida } from './errores.js';

/** Primer número que puede fijarse como próximo de un correlativo. */
export const NUMERO_MINIMO_DE_CORRELATIVO = 1;

/** Último número que puede fijarse: queda lejos del tope de `integer` para no acercarse a él. */
export const NUMERO_MAXIMO_DE_CORRELATIVO = 9_999_999;

/** El número que se quiere fijar como próximo no es entero o sale del rango permitido. */
export class NumeroDeCorrelativoFueraDeRango extends DatoInvalido {
  readonly codigo = 'numero_de_correlativo_fuera_de_rango';

  constructor(numero: number) {
    super(
      `El número ${numero} no es válido: debe ser un entero de ${NUMERO_MINIMO_DE_CORRELATIVO} a ${NUMERO_MAXIMO_DE_CORRELATIVO}.`,
    );
  }
}

/** Un correlativo solo sube: no se puede fijar un próximo menor al que ya corresponde. */
export class CorrelativoNoPuedeBajar extends ReglaDeNegocioInfringida {
  readonly codigo = 'correlativo_no_puede_bajar';

  constructor(actual: number, pedido: number) {
    super(`El próximo número ya es ${actual}; no se puede bajar a ${pedido}.`, { actual, pedido });
  }
}

/** Valida que `numero` sea un entero dentro del rango permitido para fijar un próximo. */
export function exigirNumeroDeCorrelativoEnRango(numero: number): void {
  const enRango = numero >= NUMERO_MINIMO_DE_CORRELATIVO && numero <= NUMERO_MAXIMO_DE_CORRELATIVO;
  if (!Number.isInteger(numero) || !enRango) throw new NumeroDeCorrelativoFueraDeRango(numero);
}
