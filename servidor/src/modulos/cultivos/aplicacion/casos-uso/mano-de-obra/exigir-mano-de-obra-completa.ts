import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FaltaLaManoDeObra, type LoQueSeCierra } from '../../../dominio/errores-de-cierres.js';
import { laboresSinPagar } from '../../../dominio/mano-de-obra-estimada.js';
import type { ManoDeObraDePlanilla } from '../../puertos/mano-de-obra.js';

/**
 * Un ciclo con costo acumulado no se cierra con labores de Planilla sin pagar (§10.3): ni al liquidarlo ni al pasar a
 * Activos fijos el de formación de una plantación.
 * @throws FaltaLaManoDeObra si quedan labores sin pagar.
 */
export async function exigirManoDeObraCompleta(
  planilla: ManoDeObraDePlanilla,
  operador: Operador,
  { cicloId, de }: { cicloId: string; de: LoQueSeCierra },
): Promise<void> {
  const pendientes = laboresSinPagar((await planilla.delCiclo(operador, cicloId)) ?? []);
  if (pendientes > 0) throw new FaltaLaManoDeObra(pendientes, de);
}
