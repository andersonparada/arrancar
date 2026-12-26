import type { DestinoRepartido } from '../../dominio/reparto/destinos-al-aprobar.js';
import type { PendienteDeUnDia } from '../../dominio/dias-de-cuadrilla/dias-al-aprobar.js';

/** Lo que los días de El día de la cuadrilla todavía deben antes de calcular o aprobar una planilla. */
export interface DiasAlAprobar {
  /** Se vea o no el día; de los que no se ven no se dice la cuadrilla ni cuál es. */
  pendientes(planillaId: string): Promise<PendienteDeUnDia[]>;
  /** Lo que el último cálculo repartió de lo trabajado sin siembra, con el destino que hoy dice cada labor. */
  destinosDelReparto(planillaId: string): Promise<DestinoRepartido[]>;
}
