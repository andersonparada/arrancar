import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias.js';

/** Quienes vinieron el último día en que alguien vino, en esa finca. */
export async function ultimoConGente({
  cuadrillaId,
  localidadId,
  fecha,
}: puertos.CuadrillaDeLaPropuesta): Promise<puertos.UltimoConGente | null> {
  const resultado = await transaccionEnCurso().execute<{ fecha: string; trabajador_id: string }>(sql`
    with presentes as (
      select d.fecha, a.trabajador_id
        from planilla.dias_de_cuadrilla d
        join planilla.asistencias_del_dia a on a.dia_id = d.id and a.vigente and a.situacion = 'presente'
       where d.cuadrilla_id = ${cuadrillaId} and d.localidad_id = ${localidadId} and d.estado = 'vigente'
         and d.fecha < ${fecha}::date)
    select fecha::text as fecha, trabajador_id from presentes where fecha = (select max(fecha) from presentes)`);
  const [primera] = resultado.rows;
  return primera ? { fecha: primera.fecha, personas: resultado.rows.map((f) => f.trabajador_id) } : null;
}

/**
 * El primer día con gente posterior a la fecha, solo cuando la cuadrilla no tiene ninguno anterior: de ahí se toma la
 * gente al pasar un cuaderno atrasado.
 */
export async function gentePosteriorDesde({
  cuadrillaId,
  fecha,
}: puertos.CuadrillaDeLaPropuesta): Promise<string | null> {
  const resultado = await transaccionEnCurso().execute<{ fecha: string | null }>(sql`
    select min(d.fecha) filter (where d.fecha > ${fecha}::date)::text as fecha
      from planilla.dias_de_cuadrilla d
     where d.cuadrilla_id = ${cuadrillaId} and d.estado = 'vigente'
       and exists (select 1 from planilla.asistencias_del_dia p where p.dia_id = d.id and p.vigente)
    having count(*) filter (where d.fecha < ${fecha}::date) = 0`);
  return resultado.rows[0]?.fecha ?? null;
}

interface Fila extends Record<string, unknown> {
  forma_de_labor_id: string;
  por_persona: string;
  total: string;
  fecha: string;
}

/** Por forma a destajo: la mayor cantidad de una persona y el mayor total de una labor en un día. Sin dinero. */
export async function cantidadesDeAntes(
  { cuadrillaId, fecha }: puertos.CuadrillaDeLaPropuesta,
  desde: string,
): Promise<Map<string, puertos.CantidadesDeAntes>> {
  const resultado = await transaccionEnCurso().execute<Fila>(sql`
    with labores as (
      select t.forma_de_labor_id, d.fecha, max(r.cantidad) as por_persona, sum(r.cantidad) as total
        from planilla.dias_de_cuadrilla d
        join planilla.tarjetas_del_dia t on t.dia_id = d.id and t.vigente
        join planilla.renglones_del_dia r on r.tarjeta_id = t.id and r.vigente and r.cantidad is not null
       where d.cuadrilla_id = ${cuadrillaId} and d.estado = 'vigente'
         and d.fecha >= ${desde}::date and d.fecha < ${fecha}::date
       group by t.forma_de_labor_id, t.id, d.fecha)
    select distinct on (forma_de_labor_id) forma_de_labor_id, total, fecha::text as fecha,
           max(por_persona) over (partition by forma_de_labor_id) as por_persona
      from labores
     order by forma_de_labor_id, total desc, fecha desc`);
  return new Map(
    resultado.rows.map((f) => [
      f.forma_de_labor_id,
      { porPersona: Number(f.por_persona), total: Number(f.total), fecha: f.fecha },
    ]),
  );
}
