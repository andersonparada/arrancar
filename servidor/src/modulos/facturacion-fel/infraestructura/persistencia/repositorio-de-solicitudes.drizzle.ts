import { and, count, desc, eq, isNull, notInArray, or, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ContenidoDeSolicitud,
  DuenoDeLaSolicitud,
  NuevaSolicitud,
  RepositorioDeSolicitudes,
  ResolucionDelRechazo,
} from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { contenidosDeSolicitud } from './contenidos.tablas.js';
import { aSolicitud } from './mapeador-de-solicitud.js';
import { solicitudes } from './solicitudes.tablas.js';

const delDueno = ({ recursoDueno, documentoDuenoId, operacion }: DuenoDeLaSolicitud) =>
  and(
    eq(solicitudes.recursoDueno, recursoDueno!),
    eq(solicitudes.documentoDuenoId, documentoDuenoId!),
    eq(solicitudes.operacion, operacion),
  );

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

  async viva(dueno: DuenoDeLaSolicitud) {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(solicitudes)
      .where(
        and(
          delDueno(dueno),
          notInArray(solicitudes.estado, ['rechazada', 'cancelada']),
          isNull(solicitudes.sustituidaEn),
        ),
      );
    return fila ? aSolicitud(fila) : null;
  }

  async hayRechazada(dueno: DuenoDeLaSolicitud, conexionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: solicitudes.id })
      .from(solicitudes)
      .where(
        and(
          delDueno(dueno),
          or(
            eq(solicitudes.aceptacion, 'rechazada'),
            and(eq(solicitudes.estado, 'rechazada'), eq(solicitudes.conexionId, conexionId)),
          ),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  /** El contenido no lo lee ninguna política: sale de la función de la base, solo de una rechazada. */
  async rechazadaPorLaSat(dueno: DuenoDeLaSolicitud, id: string) {
    const [fila] = await transaccionEnCurso()
      .select({
        conexionId: solicitudes.conexionId,
        documento: sql<DocumentoNeutral | null>`facturacion_fel.documento_rechazado_por_la_sat(${solicitudes.id})`,
      })
      .from(solicitudes)
      .where(and(delDueno(dueno), eq(solicitudes.id, id), eq(solicitudes.aceptacion, 'rechazada')));
    return fila?.documento ? { conexionId: fila.conexionId, documento: fila.documento } : null;
  }

  async marcarSustituida(id: string): Promise<void> {
    await transaccionEnCurso()
      .update(solicitudes)
      .set({ sustituidaEn: new Date() })
      .where(and(eq(solicitudes.id, id), eq(solicitudes.aceptacion, 'rechazada'), isNull(solicitudes.sustituidaEn)));
  }

  async resolverRechazadas(dueno: DuenoDeLaSolicitud, resolucion: ResolucionDelRechazo): Promise<void> {
    const deFuera =
      resolucion.como === 'sustituida_fuera'
        ? { sustituidaEn: sql`coalesce(${solicitudes.sustituidaEn}, now())`, sustitutaExterna: resolucion.sustituta }
        : {};
    await transaccionEnCurso()
      .update(solicitudes)
      .set({ rechazoResuelto: resolucion.como, ...deFuera })
      .where(and(delDueno(dueno), eq(solicitudes.aceptacion, 'rechazada'), isNull(solicitudes.rechazoResuelto)));
  }

  async hayRechazoSinEntregar(dueno: DuenoDeLaSolicitud): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: solicitudes.id })
      .from(solicitudes)
      .where(and(delDueno(dueno), eq(solicitudes.estado, 'rechazada'), isNull(solicitudes.entregadaAlDuenoEn)));
    return filas.length > 0;
  }

  async atenderRechazadas(dueno: DuenoDeLaSolicitud): Promise<string | null> {
    const tx = transaccionEnCurso();
    const sinAtender = and(delDueno(dueno), eq(solicitudes.estado, 'rechazada'), isNull(solicitudes.atendidaEn));
    const [ultima] = await tx
      .select({ id: solicitudes.id })
      .from(solicitudes)
      .where(sinAtender)
      .orderBy(desc(solicitudes.creadoEn))
      .limit(1);
    if (!ultima) return null;
    await tx.update(solicitudes).set({ atendidaEn: new Date() }).where(sinAtender);
    return ultima.id;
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
