/** Lo que de cada orden frena o bloquea lo retenido: su oficio, los cambios por autorizar y sus resoluciones. */
import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OficioDeAlimentos } from '../../dominio/embargos/alimentos-posteriores.js';
import type { OrdenDeLaRetencion } from '../../dominio/embargos/retencion.js';

type Columnas = Record<string, unknown>;

type Fila = {
  id: string;
  por_completar: boolean;
  entrega_ordenada: OrdenDeLaRetencion['entregaOrdenada'];
  por_error: boolean;
  destino: string | null;
  detiene_todo: boolean | null;
  detenido: string | null;
  oficio: Columnas;
  cambios: Columnas[] | null;
};

/** El oficio con las columnas de la base: así llegan también los cambios por autorizar. */
function oficioDe(columnas: Columnas, porCompletar: boolean): OficioDeAlimentos {
  const monto = columnas.monto_de_atrasos as string | number | null | undefined;
  return {
    recibidaEl: (columnas.fecha_de_notificacion ?? null) as string | null,
    porCompletar,
    inicioSegunElOficio: (columnas.inicio_segun_el_oficio ?? null) as OficioDeAlimentos['inicioSegunElOficio'],
    rigeDesde: (columnas.rige_desde ?? null) as string | null,
    traeAtrasos: (columnas.trae_atrasos ?? null) as OficioDeAlimentos['traeAtrasos'],
    montoDeAtrasos: monto === null || monto === undefined ? null : aCentavos(String(monto)),
    alcanzaLoRetenido: (columnas.alcanza_lo_retenido ?? null) as OficioDeAlimentos['alcanzaLoRetenido'],
  };
}

const ordenDe = (fila: Fila): OrdenDeLaRetencion => ({
  descuentoId: fila.id,
  porCompletar: fila.por_completar,
  entregaOrdenada: fila.entrega_ordenada,
  porError: fila.por_error,
  destino: fila.destino,
  detieneTodo: fila.detiene_todo ?? false,
  detenido: aCentavos(fila.detenido ?? '0'),
  oficios: [fila.oficio, ...(fila.cambios ?? []).map((cambio) => ({ ...fila.oficio, ...cambio }))].map((columnas) =>
    oficioDe(columnas, fila.por_completar),
  ),
});

export async function ordenesDeLasRetenciones(ids: string[]): Promise<Map<string, OrdenDeLaRetencion>> {
  const lista = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select d.id, coalesce(o.por_completar, false) as por_completar, o.entrega_ordenada,
           d.causa_del_cierre is not distinct from 'error_de_registro' or exists (
             select 1 from planilla.autorizaciones_de_embargos a where a.descuento_id = d.id
                and a.tipo = 'terminar_por_error' and a.estado in ('solicitada', 'autorizada')) as por_error,
           f.destino, f.detiene_todo, f.detenido::text as detenido,
           jsonb_build_object('fecha_de_notificacion', d.fecha_de_notificacion, 'inicio_segun_el_oficio',
             o.inicio_segun_el_oficio, 'rige_desde', o.rige_desde, 'trae_atrasos', o.trae_atrasos, 'monto_de_atrasos',
             o.monto_de_atrasos, 'alcanza_lo_retenido', o.alcanza_lo_retenido) as oficio,
           (select jsonb_agg(a.cambio -> 'nuevo') from planilla.autorizaciones_de_embargos a
             where a.descuento_id = d.id and a.estado = 'solicitada'
               and a.tipo in ('corregir_alcance', 'corregir_alimentos_atrasados')) as cambios
      from planilla.descuentos_programados d
      left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
      left join lateral planilla.freno_de_la_orden(d.id) f on true
     where d.id in (${lista})`);
  return new Map((rows as Fila[]).map((fila) => [fila.id, ordenDe(fila)]));
}
