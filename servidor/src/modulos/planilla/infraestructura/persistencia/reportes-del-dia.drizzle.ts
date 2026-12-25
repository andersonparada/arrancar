import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { ConsultasDeReportesDelDia } from '../../aplicacion/puertos/puertos-de-reportes-del-dia.js';
import { leerFilas } from './reportes.sql.js';

/** La persona de la asistencia `a`, con su código y su nombre. */
const PERSONA = sql.raw(
  `join planilla.trabajadores t on t.id = a.trabajador_id join terceros.terceros te on te.id = t.tercero_id`,
);

export class ConsultasDeReportesDelDiaDrizzle implements ConsultasDeReportesDelDia {
  /** Una fila por persona y labor; quien vino sin labor sale también. */
  trabajoPorDia({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
    return leerFilas(sql`
      select d.fecha::text as fecha, coalesce(c.nombre, 'Cuadrilla de otra localidad') as cuadrilla,
             t.codigo, te.nombre_mostrar as nombre, coalesce(tj.descripcion, 'Sin labor') as labor,
             tj.texto_del_lugar as lugar,
             case r.forma when 'dia' then 'Por día' when 'hora' then 'Por hora' when 'destajo' then 'Por tarea' end
               as forma,
             trim_scale(coalesce(r.parte, a.parte))::text as dias, trim_scale(r.horas)::text as horas,
             trim_scale(r.cantidad)::text as cantidad, r.unidad, r.importe_estimado::text as importe
        from planilla.dias_de_cuadrilla d
        join planilla.asistencias_del_dia a on a.dia_id = d.id and a.vigente and a.situacion = 'presente'
        left join planilla.renglones_del_dia r on r.asistencia_id = a.id and r.vigente
        left join planilla.tarjetas_del_dia tj on tj.id = r.tarjeta_id
        left join planilla.cuadrillas c on c.id = d.cuadrilla_id
        ${PERSONA}
       where d.estado = 'vigente' and d.fecha between ${desde}::date and ${hasta}::date
       order by d.fecha, 2, te.nombre_mostrar, tj.orden`);
  }

  complementos({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
    return leerFilas(sql`
      select l.fecha::text as fecha, t.codigo, te.nombre_mostrar as nombre, co.nombre as complemento,
             (select string_agg(distinct tj.descripcion, ', ')
                from planilla.renglones_del_dia rd
                join planilla.dias_de_cuadrilla d on d.id = rd.dia_id and d.estado = 'vigente'
                join planilla.tarjetas_del_dia tj on tj.id = rd.tarjeta_id
               where rd.vigente and rd.trabajador_id = r.trabajador_id and d.fecha = l.fecha) as labores,
             sum(l.monto)::text as monto, coalesce(sum(l.tiempo_perdido), 0)::numeric(14, 2)::text as tiempo_perdido,
             initcap(pl.estado) as planilla
        from planilla.lineas_de_recibo l
        join planilla.recibos r on r.id = l.recibo_id and r.vigente
        join planilla.planillas pl on pl.id = r.planilla_id
        join planilla.conceptos co on co.id = l.concepto_id
        join planilla.trabajadores t on t.id = r.trabajador_id
        join terceros.terceros te on te.id = t.tercero_id
       where l.fecha between ${desde}::date and ${hasta}::date
         and pl.estado in ('calculada', 'aprobada', 'pagada')
       group by l.fecha, r.trabajador_id, t.codigo, te.nombre_mostrar, co.nombre, pl.estado
       order by l.fecha, te.nombre_mostrar, co.nombre`);
  }
}
