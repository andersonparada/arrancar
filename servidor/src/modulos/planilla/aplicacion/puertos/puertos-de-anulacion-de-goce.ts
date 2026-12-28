import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import type { PlanillaQueEstorba } from '../../dominio/vacaciones/pasos-para-anular.js';

export interface PlanillasDelGoce {
  /**
   * Las de esos ids que están calculadas, aprobadas o pagadas, en el orden pedido. La que el usuario no ve por su
   * alcance sale sin id.
   */
  citadas(planillaIds: readonly string[]): Promise<PlanillaQueEstorba[]>;
  /**
   * Las calculadas con esos números cuyo período se cruza con el rango (el número se repite cada año). La que el
   * usuario no ve sale solo con su número.
   */
  calculadas(numeros: readonly number[], rango: Periodo): Promise<PlanillaQueEstorba[]>;
}
