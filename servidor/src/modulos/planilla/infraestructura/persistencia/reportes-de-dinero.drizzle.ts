import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { CriterioDelMesDelIsr } from '../../aplicacion/puertos/puertos-de-reportes.js';
import {
  NUMERO_DE_PLANILLA,
  PLANILLA_CERRADA,
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
  sumaDeLineas,
} from './reportes.sql.js';

/** El costo repartido de cada recibo, por destino, localidad y departamento. */
export function costoDeLaManoDeObra(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select co.destino, lo.nombre as localidad, coalesce(de.nombre, '') as departamento,
      count(distinct r.id)::int as recibos, sum(co.salarial) as salarial, sum(co.cargas) as cargas,
      sum(co.salarial + co.cargas) as total
    from ${RECIBOS_Y_PLANILLAS}
    join planilla.costos_de_recibo co on co.recibo_id = r.id
    join empresas.localidades lo on lo.id = co.localidad_de_destino_id
    left join core.departamentos de on de.codigo = lo.departamento_codigo
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by co.destino, lo.nombre, de.nombre
    order by co.destino, lo.nombre`);
}

/** Lo provisionado y lo pagado de cada prestación, y lo que no se pudo descontar, sumando las líneas (`l`). */
const COLUMNAS_DE_PROVISIONES = sql`
      ${sumaDeLineas('provision_aguinaldo')} as p_aguinaldo, ${sumaDeLineas('aguinaldo')} as c_aguinaldo,
        ${sumaDeLineas('provision_bono_14')} as p_bono14, ${sumaDeLineas('bono_14')} as c_bono14,
        ${sumaDeLineas('provision_vacaciones')} as p_vacaciones,
        ${sumaDeLineas('vacaciones_gozadas', 'vacaciones_compensadas')} as c_vacaciones,
        ${sumaDeLineas('provision_indemnizacion')} as p_indemnizacion, ${sumaDeLineas('indemnizacion')} as c_indemnizacion,
        coalesce(sum(l.pendiente_no_descontado), 0) as pendiente
`;

/** Saldo inicial más lo provisionado menos lo pagado de cada prestación, por trabajador activo. */
export function saldosDeProvisiones({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  const saldo = (inicial: string, provision: string, pagado: string) =>
    sql.raw(`coalesce(si.${inicial}, 0) + x.${provision} - x.${pagado}`);
  return leerFilas(sql`
    select t.codigo, te.nombre_mostrar as trabajador,
      ${saldo('aguinaldo', 'p_aguinaldo', 'c_aguinaldo')} as aguinaldo,
      ${saldo('bono14', 'p_bono14', 'c_bono14')} as bono14,
      ${saldo('vacaciones', 'p_vacaciones', 'c_vacaciones')} as vacaciones,
      ${saldo('indemnizacion', 'p_indemnizacion', 'c_indemnizacion')} as indemnizacion,
      x.pendiente as descuento_pendiente
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    left join (select trabajador_id, sum(provision_aguinaldo) as aguinaldo, sum(provision_bono14) as bono14,
        sum(provision_vacaciones) as vacaciones, sum(provision_indemnizacion) as indemnizacion
      from planilla.saldos_iniciales group by trabajador_id) si on si.trabajador_id = t.id
    left join lateral (
      select ${COLUMNAS_DE_PROVISIONES}
      from ${RECIBOS_Y_PLANILLAS} join planilla.lineas_de_recibo l on l.recibo_id = r.id
      where r.trabajador_id = t.id and r.vigente and ${PLANILLA_CERRADA} and r.periodo_hasta <= ${hasta}::date
    ) x on true
    where t.activo
    order by te.nombre_mostrar`);
}

const FORMAS = `case pg.forma when 'transferencia' then 'Transferencia' when 'cheque' then 'Cheque'
  when 'efectivo' then 'Efectivo de un retiro' else 'Efectivo sin banco' end`;

/** Lo pagado por planilla y forma de pago, y lo que falta pagar de cada planilla. */
export function sueldosPagadosYPorPagar({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${NUMERO_DE_PLANILLA} as planilla, g.nombre as grupo, pl.hasta::text as hasta,
      ${sql.raw(FORMAS)} as forma, coalesce(pg.pagador, '') as pagador, sum(pr.monto) as monto
    from ${RECIBOS_Y_PLANILLAS} join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    join planilla.pagos_de_recibos pr on pr.recibo_id = r.id and pr.vigente
    join planilla.pagos pg on pg.id = pr.pago_id and pg.estado = 'vigente'
    where r.vigente and ${PLANILLA_CERRADA} and pl.hasta between ${desde}::date and ${hasta}::date
    group by pl.id, g.nombre, pg.forma, pg.pagador
    union all
    select ${NUMERO_DE_PLANILLA}, g.nombre, pl.hasta::text, 'Por pagar', '', sum(r.neto)
    from ${RECIBOS_Y_PLANILLAS} join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    where r.vigente and ${PLANILLA_CERRADA} and r.estado_de_pago = 'pendiente' and pl.hasta between ${desde}::date and ${hasta}::date
    group by pl.id, g.nombre having sum(r.neto) > 0
    order by 3, 1, 4`);
}

/** El ISR de las líneas `isr` por mes de retención, y lo que ya se pagó a la SAT de ese mes. */
export function isrRetenidoPorMes(filtro: FiltroDeReporte, criterio: CriterioDelMesDelIsr): Promise<FilaDeReporte[]> {
  const fecha = sql.raw(criterio === 'pago' ? 'pl.fecha_de_pago' : 'pl.fecha_de_devengo');
  return leerFilas(sql`
    select q.mes::text as mes, count(distinct q.recibo)::int as recibos, sum(q.monto) as retenido,
      (select sum(pi.monto) from planilla.pagos_de_isr_retenido pi where pi.mes = q.mes and pi.estado = 'vigente') as pagado,
      (select max(pi.fecha)::text from planilla.pagos_de_isr_retenido pi where pi.mes = q.mes and pi.estado = 'vigente') as fecha_de_pago
    from (
      select date_trunc('month', ${fecha})::date as mes, r.id as recibo, l.monto
      from ${RECIBOS_Y_PLANILLAS} join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'isr'
      where l.monto > 0 and ${recibosVigentesEn(criterio === 'pago' ? 'pl.fecha_de_pago' : 'pl.fecha_de_devengo', filtro)}
    ) q
    group by q.mes
    order by q.mes`);
}

/** Cada prestación de cada finiquito de las planillas cuyo fin cae en el período. */
export function finiquitosDelPeriodo({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${NUMERO_DE_PLANILLA} as planilla, g.nombre as grupo, t.codigo, te.nombre_mostrar as trabajador,
      coalesce(replace(rl.causa_de_fin, '_', ' '), '') as causa, c.prestacion,
      c.periodo_de_prestacion::text as periodo_de_prestacion, c.calculado, c.ya_pagado, c.monto
    from planilla.computos_de_finiquito c join ${RECIBOS_Y_PLANILLAS} on r.id = c.recibo_id
    ${TRABAJADOR_Y_TERCERO}
    join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    join planilla.relaciones_laborales rl on rl.id = r.relacion_id
    where pl.tipo = 'finiquito' and r.vigente and ${PLANILLA_CERRADA} and pl.hasta between ${desde}::date and ${hasta}::date
    order by pl.hasta, te.nombre_mostrar, c.prestacion, c.periodo_de_prestacion`);
}
