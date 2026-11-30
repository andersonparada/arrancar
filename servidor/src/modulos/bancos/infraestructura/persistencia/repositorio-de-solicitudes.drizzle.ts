import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeSolicitudes } from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../../dominio/solicitud.js';
import { aprobacionesDeSolicitudes } from './aprobaciones-de-solicitudes.tablas.js';
import { mapeadorDeSolicitud } from './solicitud.mapeador.js';
import { solicitudes } from './solicitudes.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeSolicitudesDrizzle implements RepositorioDeSolicitudes {
  async agregar(solicitud: Solicitud): Promise<void> {
    await transaccionEnCurso().insert(solicitudes).values(mapeadorDeSolicitud.aFila(solicitud));
  }

  async bloquear(solicitudId: string): Promise<Solicitud | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(solicitudes)
      .where(eq(solicitudes.id, solicitudId))
      .for('update');
    return fila ? mapeadorDeSolicitud.aEntidad(fila) : null;
  }

  async guardar(solicitud: Solicitud): Promise<void> {
    await transaccionEnCurso()
      .update(solicitudes)
      .set(mapeadorDeSolicitud.aFila(solicitud))
      .where(eq(solicitudes.id, solicitud.id.valor));
  }

  async aprobadoresDe(solicitudId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ usuarioId: aprobacionesDeSolicitudes.usuarioId })
      .from(aprobacionesDeSolicitudes)
      .where(eq(aprobacionesDeSolicitudes.solicitudId, solicitudId));
    return filas.map((fila) => fila.usuarioId);
  }

  async agregarAprobacion(solicitudId: string, usuarioId: string): Promise<void> {
    const [solicitud] = await transaccionEnCurso()
      .select({ empresaId: solicitudes.empresaId })
      .from(solicitudes)
      .where(eq(solicitudes.id, solicitudId));
    await transaccionEnCurso()
      .insert(aprobacionesDeSolicitudes)
      .values({ solicitudId, usuarioId, empresaId: solicitud!.empresaId });
  }
}
