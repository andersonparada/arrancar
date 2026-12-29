import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface FechasAbiertas {
  /** `null` si la fecha cae en un mes abierto; si no, el primer día abierto de Contabilidad y de Inventarios. */
  primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null>;
}
