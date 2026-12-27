import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

/**
 * Lo devuelto vuelve a deberse: una orden cerrada como cubierta se reabre, y al anular el reintegro se cierra otra vez.
 * El cambio queda en la auditoría de la orden.
 */
export async function ajustarElCierre(
  { devoluciones, auditoria }: Pick<DependenciasDeReintegros, 'devoluciones' | 'auditoria'>,
  { id, clase }: Pick<DescuentoDto, 'id' | 'clase'>,
): Promise<void> {
  if (!esEmbargo(clase)) return;
  const anterior = await devoluciones.ajustarCierre(id);
  if (anterior === null) return;
  const accion = anterior.estado === 'terminado' ? ('reactivar' as const) : ('cerrar' as const);
  await auditoria.registrar({ recurso: RECURSO_DE_DESCUENTOS, registroId: id, accion, anterior });
}
