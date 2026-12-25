import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenDeCostoDePlanilla } from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';

/** Lo que aprobar y anular una planilla le piden a Cultivos (PL-11b), en la misma transacción. */
export interface CostoEnCultivos {
  activo(operador: Operador): Promise<boolean>;
  asignar(operador: Operador, orden: OrdenDeCostoDePlanilla): Promise<void>;
  anular(operador: Operador, datos: { planillaId: string; fecha: string }): Promise<void>;
}
