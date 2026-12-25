import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PorAtenderDto, PrecioPendienteDto } from '../../aplicacion/dto/pendientes-de-dias.dto.js';
import type { AnotadoEnDescanso, ConsultasDePendientes } from '../../aplicacion/puertos/puertos-de-atencion.js';

const TOPE = 500;

/** Las personas vigentes de días vigentes que el usuario ve (RLS), con lo que hace falta para nombrarlas. */
const PRESENTES = sql`planilla.dias_de_cuadrilla d
  join planilla.cuadrillas c on c.id = d.cuadrilla_id
  join planilla.asistencias_del_dia a on a.dia_id = d.id and a.vigente and a.situacion = 'presente'
  join planilla.trabajadores t on t.id = a.trabajador_id
  join terceros.terceros te on te.id = t.tercero_id`;

const EN_DESCANSO = sql`exists (select 1 from planilla.revisiones_del_dia z
  where z.asistencia_id = a.id and z.vigente and z.causa = 'descanso_o_asueto')`;

const columnas = (tipo: SQL, revision: SQL = sql`null::uuid, null::text, null::text`) =>
  sql`${tipo} as tipo, d.id, c.nombre, d.fecha::text, a.id, a.trabajador_id, te.nombre_mostrar, ${revision},
      ${EN_DESCANSO}`;

const conRenglon = (tipo: string, condicion: SQL): SQL => sql`
  select distinct ${columnas(sql`${tipo}::text`)}
    from ${PRESENTES}
    join planilla.renglones_del_dia r on r.asistencia_id = a.id and r.vigente
    join planilla.tarjetas_del_dia tj on tj.id = r.tarjeta_id
    join planilla.formas_de_labor f on f.id = tj.forma_de_labor_id
   where d.estado = 'vigente' and not ${EN_DESCANSO} and ${condicion}`;

/** La misma cuenta que detiene el cálculo (`dias_pendientes_de_la_planilla`), sin la planilla. */
const SIN_LABOR = sql`select ${columnas(sql`'sin_labor'::text`)}
  from ${PRESENTES}
 where d.estado = 'vigente' and not ${EN_DESCANSO} and not a.con_sueldo and not a.sin_trabajo_asignado
   and a.parte > greatest(
         (select coalesce(sum(r.parte), 0) from planilla.renglones_del_dia r where r.asistencia_id = a.id and r.vigente),
         (select coalesce(sum(n.parte_del_dia), 0) from planilla.novedades n
           where n.asistencia_del_dia_id = a.id and n.estado = 'vigente'))
   and not exists (select 1 from planilla.novedades n
                    where n.asistencia_del_dia_id = a.id and n.documento_de_origen_id = a.id
                      and n.estado = 'vigente' and n.clase = 'dias')`;

const POR_REVISAR = sql`select ${columnas(sql`'por_revisar'::text`, sql`v.id, v.causa, v.horas::text`)}
  from ${PRESENTES}
  join planilla.revisiones_del_dia v on v.asistencia_id = a.id and v.vigente and v.estado = 'pendiente'
 where d.estado = 'vigente'`;

export class ConsultasDePendientesDrizzle implements ConsultasDePendientes {
  async precios(): Promise<PrecioPendienteDto[]> {
    const { rows } = await transaccionEnCurso().execute<PrecioPendienteDto & Record<string, unknown>>(sql`
      select f.id as "formaDeLaborId", l.nombre as labor, f.forma, f.unidad, r.localidad_id as "localidadId",
             count(distinct r.trabajador_id)::int as personas, sum(coalesce(r.cantidad, r.horas))::text as cantidad,
             min(d.fecha)::text as desde
        from planilla.renglones_del_dia r
        join planilla.dias_de_cuadrilla d on d.id = r.dia_id and d.estado = 'vigente'
        join planilla.tarjetas_del_dia t on t.id = r.tarjeta_id
        join planilla.formas_de_labor f on f.id = t.forma_de_labor_id
        join planilla.labores l on l.id = f.labor_id
       where r.vigente and r.precio_pendiente and not r.usa_jornal_de_la_persona
       group by f.id, l.nombre, f.forma, f.unidad, r.localidad_id
       order by l.nombre, desde
       limit ${TOPE}`);
    return rows;
  }

  async porAtender(): Promise<PorAtenderDto[]> {
    const partes = [
      conRenglon(
        'sin_cantidad',
        sql`r.forma = 'destajo' and r.cantidad is null and (not a.con_sueldo or f.se_suma_al_dia)`,
      ),
      conRenglon('sin_jornal', sql`r.precio_pendiente and r.usa_jornal_de_la_persona`),
      SIN_LABOR,
      POR_REVISAR,
    ];
    const union = sql.join(
      partes.map((parte) => sql`(${parte})`),
      sql` union all `,
    );
    const { rows } = await transaccionEnCurso().execute<PorAtenderDto & Record<string, unknown>>(sql`
      select tipo, dia_id as "diaId", cuadrilla, fecha, asistencia_id as "asistenciaId", trabajador_id as "trabajadorId",
             nombre, revision_id as "revisionId", causa, horas, en_descanso as "enDescanso"
        from (${union})
          x(tipo, dia_id, cuadrilla, fecha, asistencia_id, trabajador_id, nombre, revision_id, causa, horas, en_descanso)
       order by fecha, cuadrilla, nombre, tipo
       limit ${TOPE}`);
    return rows;
  }

  async anotadoEnDescanso(asistenciaIds: string[]): Promise<AnotadoEnDescanso[]> {
    if (asistenciaIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<AnotadoEnDescanso & Record<string, unknown>>(sql`
      select a.id as "asistenciaId", a.parte::text as parte, a.horas_extra::text as "horasExtra",
             (select coalesce(json_agg(json_build_object('forma', r.forma, 'horas', r.horas::text)), '[]')
                from planilla.renglones_del_dia r where r.asistencia_id = a.id and r.vigente) as renglones,
             (select coalesce(json_agg(v.horas::text), '[]') from planilla.revisiones_del_dia v
               where v.asistencia_id = a.id and v.vigente and v.horas is not null) as "enOtrasRevisiones"
        from planilla.asistencias_del_dia a
       where a.id in ${asistenciaIds}`);
    return rows;
  }
}
