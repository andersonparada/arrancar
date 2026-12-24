import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CuadrillaDeLaPropuesta, PersonaPropuesta } from '../../aplicacion/puertos/puertos-de-dias.js';

interface Fila extends Record<string, unknown> {
  trabajador_id: string;
  prestado: boolean;
  contratado: boolean;
  nuevo: boolean;
  sin_marcar: boolean;
}

/** Quienes tienen condición vigente ese día, con su finca y su grupo. */
const contratados = (fecha: string) => sql`
  contratados as (
    select r.trabajador_id, r.fecha_de_inicio, c.localidad_id, c.grupo_de_pago_id
      from planilla.condiciones c join planilla.relaciones_laborales r on r.id = c.relacion_id
     where r.fecha_de_inicio <= ${fecha}::date and (r.fecha_de_fin is null or r.fecha_de_fin >= ${fecha}::date)
       and c.vigente_desde <= ${fecha}::date and (c.vigente_hasta is null or c.vigente_hasta >= ${fecha}::date))`;

/** Otra cuadrilla propia y abierta saca su gente de la misma finca y grupo. */
const hayOtraCuadrilla = ({ cuadrillaId, localidadId, grupoDePagoId }: CuadrillaDeLaPropuesta) => sql`
  exists (select 1 from planilla.cuadrillas q
           where q.clase = 'propia' and q.estado = 'abierta' and q.id <> ${cuadrillaId}
             and q.localidad_id = ${localidadId} and q.grupo_de_pago_id = ${grupoDePagoId})`;

/**
 * Los cinco días con gente anteriores a la fecha. Si no hay ninguno (se pasa un cuaderno atrasado), los cinco siguientes
 * más cercanos: dicen quién es de la cuadrilla, pero no quién vino.
 */
const losCercanos = ({ cuadrillaId, fecha }: CuadrillaDeLaPropuesta) => sql`
  con_gente as (
    select d.id, d.fecha from planilla.dias_de_cuadrilla d
     where d.cuadrilla_id = ${cuadrillaId} and d.estado = 'vigente'
       and exists (select 1 from planilla.asistencias_del_dia p where p.dia_id = d.id and p.vigente)),
  anteriores as (select id, fecha from con_gente where fecha < ${fecha}::date order by fecha desc limit 5),
  posteriores as (
    select id, fecha from con_gente
     where fecha > ${fecha}::date and not exists (select 1 from anteriores)
     order by fecha limit 5),
  ultimos as (select id, fecha from anteriores union all select id, fecha from posteriores),
  venian as (
    select a.trabajador_id, count(*) filter (where a.situacion = 'presente') as veces
      from planilla.asistencias_del_dia a join ultimos u on u.id = a.dia_id
     where a.vigente group by a.trabajador_id)`;

/**
 * Los «últimos» son días con gente: uno de «Nadie trabajó» no dice quién es de la cuadrilla. Quien se contrató después
 * sale sin marcar, y en el primer día también todos si otra cuadrilla comparte finca y grupo: marcarlos inventa gente.
 * La gente tomada de días posteriores nunca sale marcada, ni sale quien todavía no estaba contratado.
 */
const consulta = (de: CuadrillaDeLaPropuesta) => {
  const { cuadrillaId, localidadId, grupoDePagoId, fecha } = de;
  return sql`
  with ${losCercanos(de)},
  con_otra as (
    select a.trabajador_id, count(*) as veces
      from planilla.asistencias_del_dia a join planilla.dias_de_cuadrilla d on d.id = a.dia_id
     where a.vigente and a.situacion = 'presente' and d.estado = 'vigente' and d.cuadrilla_id <> ${cuadrillaId}
       and d.fecha < ${fecha}::date and d.fecha >= (select min(fecha) from ultimos)
     group by a.trabajador_id),
  ${contratados(fecha)}
  select v.trabajador_id, coalesce(o.veces, 0) > v.veces as prestado,
         exists (select 1 from contratados c where c.trabajador_id = v.trabajador_id) as contratado,
         false as nuevo, exists (select 1 from posteriores) as sin_marcar
    from venian v left join con_otra o on o.trabajador_id = v.trabajador_id
   where not exists (select 1 from posteriores)
      or exists (select 1 from contratados c where c.trabajador_id = v.trabajador_id)
  union all
  select c.trabajador_id, false, true, exists (select 1 from ultimos),
         exists (select 1 from ultimos) or ${hayOtraCuadrilla(de)}
    from contratados c
   where c.localidad_id = ${localidadId} and c.grupo_de_pago_id = ${grupoDePagoId}
     and c.trabajador_id not in (select trabajador_id from venian)
     and c.fecha_de_inicio > coalesce((select max(fecha) from ultimos), '-infinity'::date)`;
};

export async function personasPropuestas(de: CuadrillaDeLaPropuesta): Promise<PersonaPropuesta[]> {
  const resultado = await transaccionEnCurso().execute<Fila>(consulta(de));
  return resultado.rows.map((f) => ({
    trabajadorId: f.trabajador_id,
    prestado: f.prestado,
    contratado: f.contratado,
    nuevo: f.nuevo,
    sinMarcar: f.sin_marcar,
  }));
}
