import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface VentasParaRecetas {
  /** Si la cuenta puede vender: solo entonces se ofrece hacer algo «al momento de venderlo». */
  estaActivo(operador: Operador): Promise<boolean>;
}
