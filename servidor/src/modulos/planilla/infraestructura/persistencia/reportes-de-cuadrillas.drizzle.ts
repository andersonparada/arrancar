import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type {
  ConsultasDeReportesDeCuadrillas,
  ContratistaConJornadas,
  SinRepartirDeUnaCuadrilla,
} from '../../aplicacion/puertos/puertos-de-reportes-de-cuadrillas.js';
import { leerFilas } from './reportes.sql.js';

/** La cuadrilla puede ser de una localidad base que el usuario no ve, aunque vea la jornada. */
const NOMBRE = sql.raw(`coalesce(c.nombre, 'Cuadrilla de otra localidad')`);
const JORNADAS = sql.raw(`planilla.jornadas_de_cuadrilla j left join planilla.cuadrillas c on c.id = j.cuadrilla_id`);

const vigentesEn = ({ desde, hasta }: FiltroDeReporte): SQL =>
  sql`j.estado = 'vigente' and j.fecha between ${desde}::date and ${hasta}::date`;

const SITUACION = sql.raw(`case
    when j.clase = 'contratista' then 'De un contratista'
    when j.repartida_en is null then 'Sin repartir'
    when r.estado = 'cerrada' then 'En planilla cerrada'
    when r.estado = 'calculada' then 'En planilla calculada'
    else 'Repartida' end`);

const MONTO_ESPERADO =
  sql.raw(`case when j.clase = 'contratista' and coalesce(j.tarifa_diaria, j.tarifa_por_unidad) is not null
    then round(j.jornales * coalesce(j.tarifa_diaria, 0) + coalesce(j.unidades, 0) * coalesce(j.tarifa_por_unidad, 0), 2)::text
    end`);

export class ConsultasDeReportesDeCuadrillasDrizzle implements ConsultasDeReportesDeCuadrillas {
  jornadas(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
    return leerFilas(sql`
      select j.fecha::text as fecha, ${NOMBRE} as cuadrilla,
             case j.clase when 'propia' then 'Propia' else 'Contratista' end as clase,
             l.nombre as localidad, g.nombre as grupo, j.personas::int as personas,
             j.jornales::text as jornales, j.unidades::text as unidades, j.unidad,
             ${SITUACION} as situacion, nullif(trim(concat(u.nombres, ' ', u.apellidos)), '') as repartida_por,
             ${MONTO_ESPERADO} as monto_esperado
        from ${JORNADAS}
        left join empresas.localidades l on l.id = j.localidad_id
        left join planilla.grupos_de_pago g on g.id = j.grupo_de_pago_id
        left join core.usuarios u on u.id = j.repartida_por
        left join planilla.repartos_en_planilla(array(select id from planilla.jornadas_de_cuadrilla)) r
          on r.jornada_id = j.id
       where ${vigentesEn(filtro)}
       order by j.fecha, 2, j.id`);
  }

  resumenPorCuadrilla(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
    return leerFilas(sql`
      select ${NOMBRE} as cuadrilla, count(*)::int as jornadas, sum(j.personas)::int as personas,
             sum(j.jornales)::text as jornales, sum(j.unidades)::text as unidades, j.unidad
        from ${JORNADAS}
       where ${vigentesEn(filtro)}
       group by j.cuadrilla_id, c.nombre, j.unidad
       order by 1, j.unidad`);
  }

  personasDeCadaJornada(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
    return leerFilas(sql`
      select j.fecha::text as fecha, ${NOMBRE} as cuadrilla, t.codigo, te.nombre_mostrar as nombre,
             a.jornales::text as jornales, a.unidades::text as unidades,
             case a.se_paga_por when 'dia' then 'Por día' when 'tarea' then 'Por tarea'
                  when 'dia_y_tarea' then 'Día y tarea' else 'Sueldo' end as cobro
        from ${JORNADAS}
        join planilla.asistentes_de_jornada a on a.jornada_id = j.id and a.vigente
        join planilla.trabajadores t on t.id = a.trabajador_id
        join terceros.terceros te on te.id = t.tercero_id
       where ${vigentesEn(filtro)}
       order by j.fecha, 2, te.nombre_mostrar`);
  }

  async contratistasConJornadas(filtro: FiltroDeReporte): Promise<ContratistaConJornadas[]> {
    const resultado = await transaccionEnCurso().execute<ContratistaConJornadas & Record<string, unknown>>(sql`
      select c.nombre as cuadrilla, min(j.fecha)::text as desde,
             c.numero_patronal_del_contratista as "numeroPatronalDelContratista",
             c.contrato_escrito as "contratoEscrito", c.medios_propios as "mediosPropios",
             c.empresa_dirige_el_trabajo as "empresaDirigeElTrabajo", c.documento_de_cobro as "documentoDeCobro"
        from planilla.jornadas_de_cuadrilla j
        join planilla.cuadrillas c on c.id = j.cuadrilla_id
       where j.clase = 'contratista' and ${vigentesEn(filtro)}
       group by c.id
       order by c.nombre`);
    return resultado.rows;
  }

  async sinRepartir(corte: string): Promise<SinRepartirDeUnaCuadrilla[]> {
    const resultado = await transaccionEnCurso().execute<SinRepartirDeUnaCuadrilla & Record<string, unknown>>(sql`
      select ${NOMBRE} as cuadrilla, min(j.fecha)::text as desde, count(*)::int as jornadas
        from ${JORNADAS}
       where j.clase = 'propia' and j.estado = 'vigente' and j.repartida_en is null and j.fecha <= ${corte}::date
       group by j.cuadrilla_id, c.nombre
       order by 1`);
    return resultado.rows;
  }
}
