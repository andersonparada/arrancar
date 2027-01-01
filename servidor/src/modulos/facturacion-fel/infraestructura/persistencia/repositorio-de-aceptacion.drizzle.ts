import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  PendientesDeLaSat,
  RepositorioDeAceptacion,
  SolicitudPorMarcar,
} from '../../aplicacion/puertos/repositorio-de-aceptacion.js';
import { solicitudes as s } from './solicitudes.tablas.js';

const columnas = {
  solicitudId: s.id,
  conexionId: s.conexionId,
  recursoDueno: s.recursoDueno,
  documentoDuenoId: s.documentoDuenoId,
  autorizacion: s.autorizacion,
  serie: s.serie,
  numero: s.numero,
  emitidoEn: s.emitidoEn,
};

/** Solo lo que su dueño ya registró: antes no hay a quién avisar. */
const porMarcar = () =>
  and(
    eq(s.operacion, 'emitir'),
    eq(s.clase, 'documento'),
    eq(s.estado, 'certificada'),
    eq(s.aceptacion, 'sin_confirmar'),
    isNull(s.anuladoEn),
    isNotNull(s.entregadaAlDuenoEn),
  );

const ES_NOTA = sql`s.tipo_dte in ('NCRE', 'NDEB', 'NABN')`;

/** Rechazada por la SAT que nadie resolvió ni reemplazó con otra certificada. */
const SIN_RESOLVER = sql`s.estado = 'certificada' and s.aceptacion = 'rechazada' and s.rechazo_resuelto is null
  and not exists (select 1 from facturacion_fel.solicitudes otra
    where otra.recurso_dueno = s.recurso_dueno and otra.documento_dueno_id = s.documento_dueno_id
      and otra.operacion = 'emitir' and otra.estado = 'certificada' and otra.aceptacion is distinct from 'rechazada')`;

/** Una cadena con dos rechazos es un solo documento por resolver. */
const CADENA = sql`(s.recurso_dueno, s.documento_dueno_id)`;

async function pendientesDelMes(mes: string): Promise<PendientesDeLaSat> {
  const { rows } = await transaccionEnCurso().execute<Record<keyof PendientesDeLaSat, number>>(sql`
    select count(*) filter (where s.estado = 'certificada' and s.aceptacion = 'sin_confirmar')::int as "sinConfirmar",
           count(distinct ${CADENA}) filter (where ${SIN_RESOLVER} and not ${ES_NOTA})::int as rechazadas,
           count(*) filter (where ${ES_NOTA}
             and s.estado in ('pendiente', 'enviando', 'incierta', 'recibida', 'en_revision'))::int as "notasEnTramite",
           count(distinct ${CADENA}) filter (where ${SIN_RESOLVER} and ${ES_NOTA})::int as "notasSinDecidir"
    from facturacion_fel.solicitudes s
    where s.operacion = 'emitir' and s.clase = 'documento' and s.anulado_en is null
      and to_char(s.emitido_en at time zone 'America/Guatemala', 'YYYY-MM') = ${mes}`);
  return rows[0]!;
}

export class RepositorioDeAceptacionDrizzle implements RepositorioDeAceptacion {
  async porConfirmar(): Promise<SolicitudPorMarcar[]> {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(s)
      .where(porMarcar())
      .orderBy(asc(s.emitidoEn), asc(s.id));
    return filas as SolicitudPorMarcar[];
  }

  async tomar(solicitudId: string): Promise<SolicitudPorMarcar | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnas)
      .from(s)
      .where(and(eq(s.id, solicitudId), porMarcar()))
      .for('update');
    return (fila as SolicitudPorMarcar | undefined) ?? null;
  }

  async marcar(
    solicitudId: string,
    { aceptacion, motivo }: { aceptacion: 'aceptada' | 'rechazada'; motivo: string | null },
  ): Promise<void> {
    await transaccionEnCurso()
      .update(s)
      .set({ aceptacion, aceptacionEn: new Date(), motivoDeLaSat: motivo })
      .where(eq(s.id, solicitudId));
  }

  pendientesDelMes(mes: string): Promise<PendientesDeLaSat> {
    return pendientesDelMes(mes);
  }
}
