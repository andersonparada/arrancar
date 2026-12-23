/** Lo perdonado y lo anulado, para los reportes de §37.23, punto 13. */
import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { leerFilas, NUMERO_DE_PLANILLA, PLANILLA_CERRADA } from './reportes.sql.js';
import { CLASE_DE_DESCUENTO, DEL_DESCUENTO, dia, SUBTIPO_DE_DEUDA } from './reportes-de-descuentos.sql.js';

const INGRESO_AFECTO = sql.raw(`c.tratamiento = 'ingreso_afecto_en_planilla'`);

/** Aplicado, pendiente de planilla y fuera de planilla son excluyentes: la suma de los tres es el total. */
export function descuentosCondonados({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select c.fecha::text as fecha, te.nombre_mostrar as trabajador, ${CLASE_DE_DESCUENTO} as clase,
      ${SUBTIPO_DE_DEUDA} as subtipo,
      case when ${INGRESO_AFECTO} then 'Ingreso afecto en planilla' else 'Solo avisar' end as tratamiento,
      u.nombres || ' ' || u.apellidos as autor, c.motivo,
      case when ${PLANILLA_CERRADA} then 'Planilla ' || ${NUMERO_DE_PLANILLA}
        when ${INGRESO_AFECTO} then 'Entrará en la próxima planilla o en el finiquito'
        else 'No entra a planilla: lo resuelve su contador' end as estado,
      case when ${PLANILLA_CERRADA} then c.monto end as aplicado,
      case when ${PLANILLA_CERRADA} then null when ${INGRESO_AFECTO} then c.monto end as pendiente,
      case when ${PLANILLA_CERRADA} then null when ${INGRESO_AFECTO} then null else c.monto end as fuera,
      c.monto
    from planilla.condonaciones c
    join planilla.descuentos_programados d on d.id = c.descuento_id ${DEL_DESCUENTO}
    left join core.usuarios u on u.id = c.creado_por
    left join planilla.novedades n on n.id = c.novedad_id
    left join planilla.planillas pl on pl.id = n.planilla_id
    where c.estado = 'vigente' and c.fecha between ${desde}::date and ${hasta}::date
    order by c.fecha, te.nombre_mostrar`);
}

/** ¿La persona firmó o puso su huella al recibir lo que después se anuló? */
const CONSTANCIA = sql.raw(`case when exists (select 1 from planilla.entregas_de_anticipos e
  where e.descuento_id = d.id and e.entregado_en is not null) then 'tenía constancia firmada' else '' end`);

export function anuladosPorError({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select c.fecha_de_anulacion::text as fecha, te.nombre_mostrar as trabajador, 'condonación' as que, c.monto,
      ${CONSTANCIA} as constancia, c.motivo_de_anulacion as motivo
    from planilla.condonaciones c
    join planilla.descuentos_programados d on d.id = c.descuento_id ${DEL_DESCUENTO}
    where c.estado = 'anulada' and c.fecha_de_anulacion between ${desde}::date and ${hasta}::date
    union all
    select ${dia('d.actualizado_en')}::text, te.nombre_mostrar, 'descuento registrado por error', d.monto_total,
      ${CONSTANCIA}, d.motivo
    from planilla.descuentos_programados d ${DEL_DESCUENTO}
    where d.anulado_por_error and ${dia('d.actualizado_en')} between ${desde}::date and ${hasta}::date
    order by fecha, trabajador`);
}
