import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte, FiltroReservado } from '../../aplicacion/dto/reporte.dto.js';
import { leerFilas, PLANILLA_CERRADA } from './reportes.sql.js';
import { DEL_DESCUENTO, dia, sinReservados } from './reportes-de-descuentos.sql.js';

/** Quién asignó o entregó el efectivo, además de quien lo pagó, cuenta como quien lo entregó (§37.23, punto 9). */
const casosDeLaMismaPersona = (verEmbargos: boolean) => sql`
    with casos as (
      select d.fecha_de_pago as fecha, d.creado_por as usuario, 'Registró y pagó o entregó un anticipo' as que,
        d.trabajador_id, d.monto_total as monto
      from planilla.descuentos_programados d
      where d.clase = 'anticipo' and d.estado <> 'anulado' and (d.creado_por = d.pagado_por or exists (
        select 1 from planilla.entregas_de_anticipos e
        where e.descuento_id = d.id and e.vigente and e.entregado_por = d.creado_por))
      union all
      select coalesce(a.fecha_de_pago, a.fecha), a.creado_por, 'Registró y pagó un reintegro', d.trabajador_id, a.monto
      from planilla.abonos_y_reintegros a join planilla.descuentos_programados d on d.id = a.descuento_id
      where a.tipo = 'reintegro' and a.estado = 'vigente' and a.forma in ('transferencia', 'cheque')
        and a.creado_por = coalesce(a.pagado_por, a.creado_por) and ${sinReservados(verEmbargos)}
      union all
      select a.fecha, a.creado_por, 'Recibió en efectivo el abono de un descuento que registró o pagó',
        d.trabajador_id, a.monto
      from planilla.abonos_y_reintegros a join planilla.descuentos_programados d on d.id = a.descuento_id
      where a.tipo = 'abono' and a.forma = 'efectivo' and a.estado = 'vigente'
        and (a.creado_por in (d.creado_por, d.pagado_por) or exists (
          select 1 from planilla.entregas_de_anticipos e
          where e.descuento_id = d.id and e.vigente and e.entregado_por = a.creado_por))
    )`;

export function registradoYPagadoPorLaMisma(filtro: FiltroReservado): Promise<FilaDeReporte[]> {
  const { desde, hasta, verEmbargos } = filtro;
  return leerFilas(sql`
    ${casosDeLaMismaPersona(verEmbargos)}
    select c.fecha::text as fecha, u.nombres || ' ' || u.apellidos as usuario, c.que,
      te.nombre_mostrar as trabajador, c.monto
    from casos c join core.usuarios u on u.id = c.usuario
    join planilla.trabajadores t on t.id = c.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    where c.fecha between ${desde}::date and ${hasta}::date
    order by c.fecha, usuario`);
}

/** Participó antes: lo registró, lo pagó o entregó su efectivo (alias `d`). */
const participo = (usuario: string) =>
  sql.raw(`(${usuario} in (d.creado_por, d.pagado_por) or exists (select 1 from planilla.entregas_de_anticipos e
    where e.descuento_id = d.id and e.entregado_por = ${usuario}))`);

export function perdonadoOAnuladoPorLaMisma(filtro: FiltroReservado): Promise<FilaDeReporte[]> {
  const { desde, hasta, verEmbargos } = filtro;
  return leerFilas(sql`
    with casos as (
      select c.fecha, c.creado_por as usuario, 'Condonó lo que registró, pagó o entregó' as que, d.trabajador_id, c.monto
      from planilla.condonaciones c join planilla.descuentos_programados d on d.id = c.descuento_id
      where ${participo('c.creado_por')} and ${sinReservados(verEmbargos)}
      union all
      select c.fecha_de_anulacion, c.anulada_por, 'Anuló la condonación que hizo', d.trabajador_id, c.monto
      from planilla.condonaciones c join planilla.descuentos_programados d on d.id = c.descuento_id
      where c.estado = 'anulada' and c.anulada_por = c.creado_por and ${sinReservados(verEmbargos)}
      union all
      select d.fecha_de_anulacion, d.anulado_por, 'Anuló por error lo que registró, pagó o entregó', d.trabajador_id,
        d.monto_total
      from planilla.descuentos_programados d
      where d.anulado_por_error and ${participo('d.anulado_por')} and ${sinReservados(verEmbargos)}
    )
    select c.fecha::text as fecha, u.nombres || ' ' || u.apellidos as usuario, c.que,
      te.nombre_mostrar as trabajador, c.monto
    from casos c join core.usuarios u on u.id = c.usuario
    join planilla.trabajadores t on t.id = c.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    where c.fecha between ${desde}::date and ${hasta}::date
    order by c.fecha, usuario`);
}

/** Anticipos anteriores a las entregas o cargados por Excel: nadie firmó ni puso su huella aquí. */
export function anticiposSinConstancia({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  const fecha = sql`coalesce(d.fecha_de_entrega_anterior, d.fecha_de_pago, ${dia('d.creado_en')})`;
  return leerFilas(sql`
    select ${fecha}::text as fecha, te.nombre_mostrar as trabajador, d.vale_de_entrega_anterior as vale,
      d.monto_total as monto
    from planilla.descuentos_programados d ${DEL_DESCUENTO}
    where d.clase = 'anticipo' and d.estado not in ('anulado', 'por_pagar') and d.movimiento_id is null
      and coalesce(d.forma_de_pago, '') not in ('transferencia', 'cheque')
      and not exists (select 1 from planilla.entregas_de_anticipos e
        where e.descuento_id = d.id and e.entregado_en is not null)
      and ${fecha} between ${desde}::date and ${hasta}::date
    order by 1, 2`);
}

export function anticiposPorPagar({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${dia('d.creado_en')}::text as fecha, te.nombre_mostrar as trabajador,
      concat_ws('-', r.numero, nullif(r.anio, 0)) as retiro,
      (least(${hasta}::date, (now() at time zone 'America/Guatemala')::date) - ${dia('d.creado_en')})::int as dias,
      d.monto_total as monto
    from planilla.descuentos_programados d ${DEL_DESCUENTO}
    left join planilla.entregas_de_anticipos e on e.descuento_id = d.id and e.vigente
    left join planilla.retiros_de_efectivo r on r.id = e.retiro_id
    where d.estado = 'por_pagar' and ${dia('d.creado_en')} <= ${hasta}::date
    order by d.creado_en`);
}

export function reintegrosPorPagar({ hasta, verEmbargos }: FiltroReservado): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select a.fecha::text as fecha, te.nombre_mostrar as trabajador, a.motivo,
      (${hasta}::date - a.fecha)::int as dias, a.monto
    from planilla.abonos_y_reintegros a
    join planilla.descuentos_programados d on d.id = a.descuento_id ${DEL_DESCUENTO}
    where a.estado = 'por_pagar' and a.fecha <= ${hasta}::date and ${sinReservados(verEmbargos)}
    order by a.fecha`);
}

/** La novedad de un embargo sale de un reintegro suyo: sin ver embargos no se muestra. */
const sinNovedadReservada = (verEmbargos: boolean) => sql`not exists (
  select 1 from planilla.abonos_y_reintegros a join planilla.descuentos_programados d on d.id = a.descuento_id
  where a.id = n.documento_de_origen_id and not (${sinReservados(verEmbargos)}))`;

/** La persona no tiene ninguna relación abierta al corte. */
const conRelacionTerminada = (trabajador: string, hasta: string) => sql`not exists (
  select 1 from planilla.relaciones_laborales rl
  where rl.trabajador_id = ${sql.raw(trabajador)} and (rl.fecha_de_fin is null or rl.fecha_de_fin >= ${hasta}::date))`;

/** La novedad de descuentos que ninguna planilla tomó, de quien ya no tiene relación abierta. */
const sinTomar = (hasta: string) => sql`n.origen = 'descuentos' and n.estado = 'vigente' and n.fecha <= ${hasta}::date
    and (pl.id is null or not ${PLANILLA_CERRADA}) and ${conRelacionTerminada('n.trabajador_id', hasta)}`;

const DE_LA_NOVEDAD = sql`
    join planilla.trabajadores t on t.id = n.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    left join planilla.planillas pl on pl.id = n.planilla_id`;

/** Lo que sí se le debe a la persona: los reintegros sin tomar. */
export function reintegrosSinTomar({ hasta, verEmbargos }: FiltroReservado): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select n.fecha::text as fecha, te.nombre_mostrar as trabajador, co.nombre as concepto, n.monto
    from planilla.novedades n
    join planilla.abonos_y_reintegros r on r.id = n.documento_de_origen_id and r.tipo = 'reintegro'
    left join planilla.conceptos co on co.id = n.concepto_id ${DE_LA_NOVEDAD}
    where ${sinTomar(hasta)} and ${sinNovedadReservada(verEmbargos)}
    order by n.fecha, te.nombre_mostrar`);
}

/** Una fila por condonación: sus dos novedades (el ingreso afecto y su par) son el mismo hecho (§37.25, 2). */
export function condonacionesSinTomar({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select fecha, trabajador, monto from (
      select distinct on (c.id) c.id, n.fecha::text as fecha, te.nombre_mostrar as trabajador, n.monto
      from planilla.novedades n
      join planilla.condonaciones c on c.id = n.documento_de_origen_id and c.estado = 'vigente' ${DE_LA_NOVEDAD}
      where ${sinTomar(hasta)}
      order by c.id, n.fecha
    ) una order by fecha, trabajador`);
}

/** Lo que no se ha pagado ni tomado: reintegros por pagar o en planilla, y condonaciones sin planilla. */
const pendientesDeDescuentos = (verEmbargos: boolean) => sql`
    with pendientes as (
      select a.trabajador_id, a.fecha, a.monto, 'reintegro_sin_pagar' as aviso
      from (select d.trabajador_id, a.fecha, a.monto, a.estado, d.clase from planilla.abonos_y_reintegros a
        join planilla.descuentos_programados d on d.id = a.descuento_id
        where a.tipo = 'reintegro' and ${sinReservados(verEmbargos)}) a
      where a.estado = 'por_pagar'
      union all
      select n.trabajador_id, n.fecha, r.monto, 'reintegro_sin_pagar'
      from planilla.novedades n
      join planilla.abonos_y_reintegros r on r.id = n.documento_de_origen_id and r.estado = 'vigente'
      join planilla.descuentos_programados d on d.id = r.descuento_id
      left join planilla.planillas pl on pl.id = n.planilla_id
      where n.origen = 'descuentos' and n.estado = 'vigente' and (pl.id is null or not ${PLANILLA_CERRADA})
        and ${sinReservados(verEmbargos)}
      union all
      select distinct on (c.id) n.trabajador_id, c.fecha, null::numeric, 'condonacion_sin_tomar'
      from planilla.novedades n
      join planilla.condonaciones c on c.id = n.documento_de_origen_id and c.estado = 'vigente'
      left join planilla.planillas pl on pl.id = n.planilla_id
      where n.origen = 'descuentos' and n.estado = 'vigente' and (pl.id is null or not ${PLANILLA_CERRADA})
    )`;

/**
 * Para «Contingencia laboral» (§37.23, punto 13): a quien ya no tiene relación abierta, el reintegro por pagar o sin
 * tomar se le debe (con su monto); la condonación sin tomar solo se avisa, porque no se le debe nada.
 */
export function deudasDeDescuentosDeQuienSeFue({ hasta, verEmbargos }: FiltroReservado): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    ${pendientesDeDescuentos(verEmbargos)}
    select p.aviso, te.nombre_mostrar as trabajador, p.fecha::text as desde, p.monto
    from pendientes p
    join planilla.trabajadores t on t.id = p.trabajador_id join terceros.terceros te on te.id = t.tercero_id
    where p.fecha <= ${hasta}::date and ${conRelacionTerminada('p.trabajador_id', hasta)}
    order by p.fecha, te.nombre_mostrar`);
}
