import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LaborPendiente } from '../../dominio/mano-de-obra-estimada.js';

/** La mano de obra anotada en «El día de la cuadrilla» que la siembra todavía no tiene como costo. */
export interface ManoDeObraDePlanilla {
  /**
   * Lo pendiente de cada labor vigente de la siembra que paga Planilla. Nulo si Planilla está apagada o la siembra no
   * tiene labores de esas: entonces no se ofrece ni se nombra.
   */
  delCiclo(operador: Operador, cicloId: string): Promise<LaborPendiente[] | null>;
}
