import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un dato del suministro de alimento no cumple sus reglas (cantidad, kilos, fecha u observaciones). */
export class SuministroInvalido extends DatoInvalido {
  readonly codigo = 'suministro_invalido';
}
