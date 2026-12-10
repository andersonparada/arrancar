import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un dato del pesaje no cumple sus reglas (peso, método o condición corporal). */
export class PesajeInvalido extends DatoInvalido {
  readonly codigo = 'pesaje_invalido';
}

/** Un dato del pesaje de un lote no cumple sus reglas (cabezas pesadas, peso total o fecha). */
export class PesajeDeLoteInvalido extends DatoInvalido {
  readonly codigo = 'pesaje_de_lote_invalido';
}
