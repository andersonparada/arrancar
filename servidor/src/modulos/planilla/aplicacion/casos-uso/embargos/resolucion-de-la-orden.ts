import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { RepositorioDeResoluciones, ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';

/**
 * La resolución vigente que nombra la orden, bloqueada hasta el final de la transacción.
 * @throws RecursoNoEncontrado
 */
export async function resolucionDeLaOrden(
  resoluciones: RepositorioDeResoluciones,
  { resolucionId, descuentoId }: { resolucionId: string; descuentoId: string },
): Promise<ResolucionRegistrada> {
  const resolucion = await resoluciones.bloquear(resolucionId);
  const nombra =
    resolucion?.descuentoId === descuentoId ||
    resolucion?.otrasOrdenes.some((orden) => orden.descuentoId === descuentoId);
  if (!resolucion || resolucion.anulada || !nombra) throw new RecursoNoEncontrado('La resolución');
  return resolucion;
}
