import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { leerFilas, NUMERO_DE_PLANILLA, PLANILLA_CERRADA } from './reportes.sql.js';

/** El trabajador de un descuento (alias `d`) y su nombre, bajo los alias `t` y `te`. */
const DEL_DESCUENTO = sql.raw(
  `join planilla.trabajadores t on t.id = d.trabajador_id join terceros.terceros te on te.id = t.tercero_id`,
);

export function descuentosCondonados({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select c.fecha::text as fecha, te.nombre_mostrar as trabajador, d.clase, c.motivo,
      case when ${PLANILLA_CERRADA} then ${NUMERO_DE_PLANILLA} else 'sin planilla' end as planilla,
      case when ${PLANILLA_CERRADA} then c.monto end as aplicado,
      case when ${PLANILLA_CERRADA} then null else c.monto end as pendiente, c.monto
    from planilla.condonaciones c
    join planilla.descuentos_programados d on d.id = c.descuento_id ${DEL_DESCUENTO}
    left join planilla.novedades n on n.id = c.novedad_id
    left join planilla.planillas pl on pl.id = n.planilla_id
    where c.estado = 'vigente' and c.fecha between ${desde}::date and ${hasta}::date
    order by c.fecha, te.nombre_mostrar`);
}

/** El día en Guatemala de una marca de tiempo: la base guarda UTC y de noche ya sería «mañana». */
const dia = (columna: string) => sql.raw(`(${columna} at time zone 'America/Guatemala')::date`);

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

/** Anticipos, reintegros y abonos en efectivo que pasaron dos veces por las mismas manos. */
const CASOS_DE_LA_MISMA_PERSONA = sql.raw(`
    with casos as (
      select d.fecha_de_pago as fecha, d.creado_por as usuario, 'Registró y pagó o entregó un anticipo' as que,
        d.trabajador_id, d.monto_total as monto
      from planilla.descuentos_programados d
      where d.clase = 'anticipo' and d.estado <> 'anulado' and (d.creado_por = d.pagado_por or exists (
        select 1 from planilla.entregas_de_anticipos e
        where e.descuento_id = d.id and e.vigente and e.entregado_por = d.creado_por))
      union all
      select a.fecha, a.creado_por, 'Registró y pagó un reintegro', d.trabajador_id, a.monto
      from planilla.abonos_y_reintegros a join planilla.descuentos_programados d on d.id = a.descuento_id
      where a.tipo = 'reintegro' and a.estado = 'vigente' and a.creado_por = coalesce(a.pagado_por, a.creado_por)
      union all
      select a.fecha, a.creado_por, 'Recibió en efectivo el abono de un descuento que registró o pagó',
        d.trabajador_id, a.monto
      from planilla.abonos_y_reintegros a join planilla.descuentos_programados d on d.id = a.descuento_id
      where a.tipo = 'abono' and a.forma = 'efectivo' and a.estado = 'vigente'
        and (a.creado_por in (d.creado_por, d.pagado_por) or exists (
          select 1 from planilla.entregas_de_anticipos e
          where e.descuento_id = d.id and e.vigente and e.entregado_por = a.creado_por))
    )`);

export function registradoYPagadoPorLaMisma({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    ${CASOS_DE_LA_MISMA_PERSONA}
    select c.fecha::text as fecha, u.nombres || ' ' || u.apellidos as usuario, c.que,
      te.nombre_mostrar as trabajador, c.monto
    from casos c join core.usuarios u on u.id = c.usuario
    join planilla.trabajadores t on t.id = c.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    where c.fecha between ${desde}::date and ${hasta}::date
    order by c.fecha, usuario`);
}

export function anticiposPorPagar({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${dia('d.creado_en')}::text as fecha, te.nombre_mostrar as trabajador,
      r.numero::text || '-' || r.anio::text as retiro, (${hasta}::date - ${dia('d.creado_en')})::int as dias,
      d.monto_total as monto
    from planilla.descuentos_programados d ${DEL_DESCUENTO}
    left join planilla.entregas_de_anticipos e on e.descuento_id = d.id and e.vigente
    left join planilla.retiros_de_efectivo r on r.id = e.retiro_id
    where d.estado = 'por_pagar' and ${dia('d.creado_en')} <= ${hasta}::date
    order by d.creado_en`);
}

export function reintegrosPorPagar({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select a.fecha::text as fecha, te.nombre_mostrar as trabajador, a.motivo,
      (${hasta}::date - a.fecha)::int as dias, a.monto
    from planilla.abonos_y_reintegros a
    join planilla.descuentos_programados d on d.id = a.descuento_id ${DEL_DESCUENTO}
    where a.estado = 'por_pagar' and a.fecha <= ${hasta}::date
    order by a.fecha`);
}

export function novedadesDeDescuentosSinTomar({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select n.fecha::text as fecha, te.nombre_mostrar as trabajador, co.nombre as concepto, n.monto
    from planilla.novedades n
    join planilla.trabajadores t on t.id = n.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    left join planilla.conceptos co on co.id = n.concepto_id
    left join planilla.planillas pl on pl.id = n.planilla_id
    where n.origen = 'descuentos' and n.estado = 'vigente' and n.fecha <= ${hasta}::date
      and (pl.id is null or not ${PLANILLA_CERRADA})
      and not exists (select 1 from planilla.relaciones_laborales rl
        where rl.trabajador_id = n.trabajador_id and (rl.fecha_de_fin is null or rl.fecha_de_fin >= ${hasta}::date))
    order by n.fecha, te.nombre_mostrar`);
}
