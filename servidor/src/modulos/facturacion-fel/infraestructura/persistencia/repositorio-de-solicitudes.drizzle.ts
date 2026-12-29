import { and, count, eq, isNull, notInArray } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ContenidoDeSolicitud,
  NuevaSolicitud,
  RepositorioDeSolicitudes,
} from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import { contenidosDeSolicitud } from './contenidos.tablas.js';
import { aSolicitud } from './mapeador-de-solicitud.js';
import { solicitudes } from './solicitudes.tablas.js';

export class RepositorioDeSolicitudesDrizzle implements RepositorioDeSolicitudes {
  async crear(nueva: NuevaSolicitud, contenido: ContenidoDeSolicitud): Promise<string> {
    const tx = transaccionEnCurso();
    const empresaId = deLaTransaccion.empresa();
    const [fila] = await tx
      .insert(solicitudes)
      .values({
        ...nueva,
        empresaId,
        cuentaId: deLaTransaccion.cuenta(),
        solicitadaPor: deLaTransaccion.usuario(),
      })
      .returning({ id: solicitudes.id });
    await tx
      .insert(contenidosDeSolicitud)
      .values({ ...contenido, frases: contenido.frases, solicitudId: fila!.id, empresaId });
    return fila!.id;
  }

  async viva({ recursoDueno, documentoDuenoId, operacion }: Parameters<RepositorioDeSolicitudes['viva']>[0]) {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(solicitudes)
      .where(
        and(
          eq(solicitudes.recursoDueno, recursoDueno!),
          eq(solicitudes.documentoDuenoId, documentoDuenoId!),
          eq(solicitudes.operacion, operacion),
          notInArray(solicitudes.estado, ['rechazada', 'cancelada']),
          isNull(solicitudes.sustituidaEn),
        ),
      );
    return fila ? aSolicitud(fila) : null;
  }

  async buscar(id: string): Promise<Solicitud | null> {
    const [fila] = await transaccionEnCurso().select().from(solicitudes).where(eq(solicitudes.id, id));
    return fila ? aSolicitud(fila) : null;
  }

  async cancelarSiPendiente(id: string): Promise<boolean> {
    const canceladas = await transaccionEnCurso()
      .update(solicitudes)
      .set({ estado: 'cancelada' })
      .where(and(eq(solicitudes.id, id), eq(solicitudes.estado, 'pendiente')))
      .returning({ id: solicitudes.id });
    return canceladas.length > 0;
  }

  async contarSinResolver(conexionId: string): Promise<number> {
    const terminadas = ['certificada', 'rechazada', 'cancelada'];
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(solicitudes)
      .where(and(eq(solicitudes.conexionId, conexionId), notInArray(solicitudes.estado, terminadas)));
    return fila!.total;
  }
}
