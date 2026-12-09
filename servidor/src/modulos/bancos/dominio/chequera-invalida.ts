import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un dato de la chequera no cumple sus reglas. */
export class ChequeraInvalida extends DatoInvalido {
  readonly codigo = 'chequera_invalida';
}
