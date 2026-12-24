import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SolicitudPendiente } from '../../aplicacion/dto/solicitud-pendiente.dto.js';
import { autorizacionesDeEmbargos as autorizaciones } from './autorizaciones-de-embargos.tablas.js';

/** Las solicitudes sin resolver de cada orden. */
export async function solicitudesPendientes(
  descuentoIds: readonly string[],
): Promise<Map<string, SolicitudPendiente[]>> {
  const porOrden = new Map<string, SolicitudPendiente[]>();
  if (descuentoIds.length === 0) return porOrden;
  const filas = await transaccionEnCurso()
    .select()
    .from(autorizaciones)
    .where(and(inArray(autorizaciones.descuentoId, [...descuentoIds]), eq(autorizaciones.estado, 'solicitada')))
    .orderBy(asc(autorizaciones.creadoEn));
  for (const { id, descuentoId, tipo, monto, creadoEn } of filas) {
    const solicitud = { id, tipo, monto, solicitadaEn: creadoEn.toISOString() };
    porOrden.set(descuentoId, [...(porOrden.get(descuentoId) ?? []), solicitud]);
  }
  return porOrden;
}
