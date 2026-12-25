import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface PreguntaDeTerceros {
  /** De esos conceptos, los que van a una cuenta que pide tercero; vacío sin Contabilidad. */
  conceptosQueLoPiden(operador: Operador, conceptoIds: string[]): Promise<string[]>;
}
