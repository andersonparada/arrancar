import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RegistradoDeLaPersona } from '../../aplicacion/puertos/puertos-de-reparto.js';

interface Fila extends Record<string, unknown> {
  trabajador_id: string;
  dias: string;
  con_ausencia: boolean;
  conceptos: string[] | null;
}

const consulta = (trabajadorIds: string[], fecha: string, sinJornada: string) => sql`
  with pedidas as (select unnest(${sql.param(trabajadorIds)}::uuid[]) as id),
  de_novedades as (
    select n.trabajador_id,
           bool_or(n.clase = 'ausencia') as con_ausencia,
           array_agg(distinct n.concepto_id::text) filter (where n.clase = 'unidades') as conceptos
      from planilla.novedades n
     where (n.fecha = ${fecha}
            or (n.clase = 'ausencia' and n.fecha < ${fecha}::date and n.fecha + ceil(n.cantidad)::int > ${fecha}::date))
       and n.estado = 'vigente' and n.trabajador_id in (select id from pedidas)
       and n.documento_de_origen_id is distinct from ${sinJornada}::uuid
     group by n.trabajador_id),
  de_dias as (
    select r.trabajador_id,
           -- Con horas con recargo el día ya está pagado: ocupa un día, o medio en el medio asueto de ley (CT art. 127).
           r.dias + case when r.horas_en_descanso = 0 then 0
                         when to_char(${fecha}::date, 'MM-DD') in ('12-24', '12-31') then 0.5
                         else 1 end as dias
      from planilla.registrado_en_la_fecha(${sql.param(trabajadorIds)}::uuid[], ${fecha}::date, ${sinJornada}::uuid, null) r)
  select p.id as trabajador_id, (coalesce(d.dias, 0) * 100)::int::text as dias,
         coalesce(n.con_ausencia, false) as con_ausencia, n.conceptos
    from pedidas p
    left join de_novedades n on n.trabajador_id = p.id
    left join de_dias d on d.trabajador_id = p.id`;

/**
 * Lo que cada persona ya tiene ese día, sin contar la jornada que se está repartiendo. Los días (también los de otros
 * repartos pagados por tarea o sueldo) cuentan los de todas las localidades (S-1); las faltas y las unidades, solo lo que
 * el usuario ve. Quien llama ya comprobó que ve a las personas.
 */
export async function registradoDeVarios(
  trabajadorIds: string[],
  fecha: string,
  sinJornada: string,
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
