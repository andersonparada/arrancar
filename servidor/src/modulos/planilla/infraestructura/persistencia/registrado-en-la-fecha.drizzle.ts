import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RegistradoDeLaPersona } from '../../aplicacion/puertos/puertos-de-reparto.js';

interface Fila extends Record<string, unknown> {
  trabajador_id: string;
  dias: string;
  con_ausencia: boolean;
  conceptos: string[] | null;
}

const consulta = (trabajadorIds: string[], fecha: string, sinJornada: string | null) => sql`
  with pedidas as (select unnest(${sql.param(trabajadorIds)}::uuid[]) as id),
  de_novedades as (
    select n.trabajador_id,
           coalesce(sum(n.cantidad) filter (where n.clase = 'dias'), 0) as dias,
           bool_or(n.clase = 'ausencia') as con_ausencia,
           array_agg(distinct n.concepto_id::text) filter (where n.clase = 'unidades') as conceptos
      from planilla.novedades n
     where n.fecha = ${fecha} and n.estado = 'vigente' and n.trabajador_id in (select id from pedidas)
       and n.documento_de_origen_id is distinct from ${sinJornada}::uuid
     group by n.trabajador_id),
  de_repartos as (
    select a.trabajador_id, sum(a.jornales) as dias
      from planilla.asistentes_de_jornada a
      join planilla.jornadas_de_cuadrilla j on j.id = a.jornada_id
     where j.fecha = ${fecha} and a.vigente and a.se_paga_por in ('tarea', 'sueldo')
       and a.trabajador_id in (select id from pedidas)
       and a.jornada_id is distinct from ${sinJornada}::uuid
     group by a.trabajador_id)
  select p.id as trabajador_id,
         ((coalesce(n.dias, 0) + coalesce(r.dias, 0)) * 100)::int::text as dias,
         coalesce(n.con_ausencia, false) as con_ausencia, n.conceptos
    from pedidas p
    left join de_novedades n on n.trabajador_id = p.id
    left join de_repartos r on r.trabajador_id = p.id`;

/**
 * Lo que cada persona ya tiene ese día, sin contar la jornada que se está repartiendo: los días anotados y los jornales
 * de otros repartos en los que cobró por tarea o por sueldo (esos no dejan novedad `dias`).
 */
export async function registradoDeVarios(
  trabajadorIds: string[],
  fecha: string,
  sinJornada: string | null,
): Promise<Map<string, RegistradoDeLaPersona>> {
  if (trabajadorIds.length === 0) return new Map();
  const resultado = await transaccionEnCurso().execute<Fila>(consulta(trabajadorIds, fecha, sinJornada));
  return new Map(
    resultado.rows.map((fila) => [
      fila.trabajador_id,
      { dias: Number(fila.dias), conAusencia: fila.con_ausencia, conceptosDeUnidades: fila.conceptos ?? [] },
    ]),
  );
}
