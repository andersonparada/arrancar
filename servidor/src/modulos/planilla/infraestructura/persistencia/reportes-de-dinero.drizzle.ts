import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import {
  NUMERO_DE_PLANILLA,
  PLANILLA_CERRADA,
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
  sumaDeLineas,
} from './reportes.sql.js';

/** El costo repartido de cada recibo, por destino, localidad y departamento de la empresa (el área interna, no el de Guatemala). */
export function costoDeLaManoDeObra(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${NOMBRE_DEL_DESTINO} as destino, lo.nombre as localidad, coalesce(de.nombre, 'Sin departamento') as departamento,
      count(distinct r.id)::int as recibos, sum(co.salarial) as salarial, sum(co.cargas) as cargas,
      sum(co.salarial + co.cargas) as total, sum(coalesce(ca.monto, 0)) as cuota_asumida
    from ${RECIBOS_Y_PLANILLAS}
    join lateral (${COSTO_POR_DESTINO}) co on true
    join empresas.localidades lo on lo.id = co.localidad_de_destino_id
    left join empresas.departamentos de on de.id = co.departamento_id
    left join lateral (${CUOTA_ASUMIDA_DEL_DESTINO}) ca on true
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by co.destino, lo.nombre, co.departamento_id, de.nombre
    order by co.destino, lo.nombre, 3`);
}

/** El destino como se lee en pantalla, impreso y Excel. */
const NOMBRE_DEL_DESTINO = sql`case co.destino when 'produccion' then 'Producción'
  when 'administracion' then 'Administración' when 'ventas' then 'Ventas' else co.destino end`;

/** El costo de un recibo (`r`) por destino: un recibo puede tener una fila por tarjeta. */
const COSTO_POR_DESTINO = sql`
  select destino, localidad_de_destino_id, departamento_id, sum(salarial) as salarial, sum(cargas) as cargas
    from planilla.costos_de_recibo where recibo_id = r.id
   group by destino, localidad_de_destino_id, departamento_id`;

/** La cuota laboral asumida del destino (`co`), de las partes de sus líneas: así se cuenta una sola vez. */
const CUOTA_ASUMIDA_DEL_DESTINO = sql`
  select sum(rp.monto) as monto
    from planilla.repartos_de_linea rp
    join planilla.lineas_de_recibo a on a.id = rp.linea_id and a.naturaleza = 'igss_laboral_asumida'
   where rp.recibo_id = r.id and rp.destino = co.destino and rp.localidad_de_destino_id = co.localidad_de_destino_id
     and rp.departamento_id is not distinct from co.departamento_id`;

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

/** El efectivo de un retiro solo está pagado cuando la persona lo recibió con su firma o huella (CT arts. 88, 92 y 102). */
const PAGADO = sql.raw(`(pg.forma <> 'efectivo' or pr.entregado_en is not null)`);

/** Lo pagado por planilla y forma de pago, y lo que falta pagar de cada planilla. */
export function sueldosPagadosYPorPagar({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  const enElPeriodo = sql`r.vigente and ${PLANILLA_CERRADA} and pl.hasta between ${desde}::date and ${hasta}::date`;
  return leerFilas(sql`
    select ${NUMERO_DE_PLANILLA} as planilla, g.nombre as grupo, pl.hasta::text as hasta,
      ${sql.raw(FORMAS)} as forma, coalesce(pg.pagador, '') as pagador, sum(pr.monto) as monto
    from ${RECIBOS_Y_PLANILLAS} join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    join planilla.pagos_de_recibos pr on pr.recibo_id = r.id and pr.vigente
    join planilla.pagos pg on pg.id = pr.pago_id and pg.estado = 'vigente'
    where ${enElPeriodo} and ${PAGADO}
    group by pl.id, g.nombre, pg.forma, pg.pagador
    union all
    select ${NUMERO_DE_PLANILLA}, g.nombre, pl.hasta::text, 'Por pagar: pendiente de entrega (en custodia)', '', sum(pr.monto)
    from ${RECIBOS_Y_PLANILLAS} join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    join planilla.pagos_de_recibos pr on pr.recibo_id = r.id and pr.vigente
    join planilla.pagos pg on pg.id = pr.pago_id and pg.estado = 'vigente' and pg.forma = 'efectivo'
    where ${enElPeriodo} and pr.entregado_en is null
    group by pl.id, g.nombre
    union all
    select ${NUMERO_DE_PLANILLA}, g.nombre, pl.hasta::text, 'Por pagar', '', sum(r.neto)
    from ${RECIBOS_Y_PLANILLAS} join planilla.grupos_de_pago g on g.id = pl.grupo_de_pago_id
    where ${enElPeriodo} and r.estado_de_pago = 'pendiente'
    group by pl.id, g.nombre having sum(r.neto) > 0
    order by 3, 1, 4`);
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
