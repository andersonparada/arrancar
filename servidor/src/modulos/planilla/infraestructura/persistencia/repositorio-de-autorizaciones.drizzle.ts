import { and, desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AutorizacionDeEmbargo,
  NuevaSolicitud,
  RepositorioDeAutorizaciones,
} from '../../aplicacion/puertos/puertos-de-embargos.js';
import type { EstadoDeAutorizacion, TipoDeAutorizacion } from '../../dominio/embargos/datos-de-autorizacion.js';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';

type Fila = typeof autorizacionesDeEmbargos.$inferSelect;

const aAutorizacion = (fila: Fila): AutorizacionDeEmbargo => ({
  id: fila.id,
  descuentoId: fila.descuentoId,
  tipo: fila.tipo,
  resolucionId: fila.resolucionId,
  monto: fila.monto,
  lineaDeReciboId: fila.lineaDeReciboId,
  enDisputaMedido: fila.enDisputaMedido,
  ordenDestinoId: fila.ordenDestinoId,
  cambio: fila.cambio,
  dejaSinEfectoAId: fila.dejaSinEfectoAId,
  causa: fila.causa,
  documentoDeRespaldo: fila.documentoDeRespaldo,
  motivo: fila.motivo,
  estado: fila.estado,
  solicitadaPor: fila.creadoPor,
  solicitadaEn: fila.creadoEn.toISOString(),
  resueltaPor: fila.resueltaPor,
  resueltaEn: fila.resueltaEn?.toISOString() ?? null,
  motivoDeResolucion: fila.motivoDeResolucion,
});

export class RepositorioDeAutorizacionesDrizzle implements RepositorioDeAutorizaciones {
  async solicitar(solicitud: NuevaSolicitud): Promise<void> {
    await transaccionEnCurso().insert(autorizacionesDeEmbargos).values(solicitud);
  }

  async dejarSinEfecto(autorizacionId: string): Promise<void> {
    await transaccionEnCurso()
      .update(autorizacionesDeEmbargos)
      .set({ estado: 'sin_efecto' })
      .where(eq(autorizacionesDeEmbargos.id, autorizacionId));
  }

  async obtener(autorizacionId: string): Promise<AutorizacionDeEmbargo | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(autorizacionesDeEmbargos)
      .where(eq(autorizacionesDeEmbargos.id, autorizacionId));
    return fila ? aAutorizacion(fila) : null;
  }

  async listar(estado: EstadoDeAutorizacion | null): Promise<AutorizacionDeEmbargo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(autorizacionesDeEmbargos)
      .where(estado ? eq(autorizacionesDeEmbargos.estado, estado) : undefined)
      .orderBy(desc(autorizacionesDeEmbargos.creadoEn));
    return filas.map(aAutorizacion);
  }

  async resolver(
    autorizacionId: string,
    { estado, motivo, documentoRevisado }: Parameters<RepositorioDeAutorizaciones['resolver']>[1],
  ): Promise<void> {
    await transaccionEnCurso()
      .update(autorizacionesDeEmbargos)
      .set({ estado, motivoDeResolucion: motivo, ...(documentoRevisado === null ? {} : { documentoRevisado }) })
      .where(eq(autorizacionesDeEmbargos.id, autorizacionId));
  }

  async frenadoMientrasEstabaPedida(autorizacionId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ frenado: boolean }>(
      sql`select planilla.frenado_mientras_estaba_pedida(${autorizacionId}::uuid) as frenado`,
    );
    return rows[0]?.frenado === true;
  }

  async hayPendiente(descuentoId: string, tipo: TipoDeAutorizacion): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: autorizacionesDeEmbargos.id })
      .from(autorizacionesDeEmbargos)
      .where(
        and(
          eq(autorizacionesDeEmbargos.descuentoId, descuentoId),
          eq(autorizacionesDeEmbargos.tipo, tipo),
          eq(autorizacionesDeEmbargos.estado, 'solicitada'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
