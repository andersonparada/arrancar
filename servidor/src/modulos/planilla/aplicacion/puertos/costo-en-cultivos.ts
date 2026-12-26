import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenDeCostoDePlanilla } from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';

/** Lo que aprobar y anular una planilla le piden a Cultivos (PL-11b), en la misma transacción. */
export interface CostoEnCultivos {
  activo(operador: Operador): Promise<boolean>;
  /** Devuelve los nombres de las siembras ya cerradas, cuyo costo quedó en variación. */
  asignar(operador: Operador, orden: OrdenDeCostoDePlanilla): Promise<string[]>;
  /** Las siembras que siguen sin el costo de esa planilla por haber estado cerradas. */
  siembrasCerradas(operador: Operador, planillaId: string): Promise<string[]>;
  anular(operador: Operador, datos: { planillaId: string; fecha: string }): Promise<void>;
}
