import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { Labor } from '../../../dominio/labor.js';
import { formaExistente, laborExistente } from '../labores/dependencias-de-labores.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

/**
 * Toma la labor y después la forma, en el mismo orden que los demás casos de uso: así no se cruzan sus candados.
 * @throws RecursoNoEncontrado
 */
export async function bloquearFormaDePrecio(
  dependencias: DependenciasDePrecios,
  formaId: string,
): Promise<{ labor: Labor; forma: FormaDeLabor }> {
  const sinTomar = await dependencias.labores.buscarForma(Identificador.desde(formaId));
  if (!sinTomar) throw new RecursoNoEncontrado('La forma de pago');
  const laborId = sinTomar.instantanea().laborId.valor;
  const labor = await laborExistente(dependencias, laborId);
  return { labor, forma: await formaExistente(dependencias, { laborId, formaId }) };
}
