import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroConParametro } from '../../aplicacion/puertos/reportes.js';
import { filasDe, periodoDe } from './lectura-de-reportes.js';

/** Los lotes que las cosechas vigentes metieron a Inventarios, con lo cosechado y su valor de referencia. */
const LOTES_DEL_CICLO = sql`lotes_p as (
  select c.ciclo_id, rc.lote_id, rc.articulo_id, sum(rc.cantidad) as cosechado,
         sum(rc.cantidad * coalesce(rc.precio_de_referencia, 0)) as valor_de_referencia
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.lote_id is not null and c.fecha <= p.hasta
   group by 1, 2, 3)`;

/** Todo lo que pasó con esos lotes en Inventarios (con la seguridad de bodegas del usuario por los documentos). */
const MOVIMIENTOS_DE_LOS_LOTES = sql`mov_p as (
  select m.lote_id, m.documento_id, m.articulo_id, m.fecha, m.cantidad, m.costo_total, d.clase, d.destino, d.causa
    from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id, p
   where m.vigente and d.estado = 'vigente' and m.fecha <= p.hasta and m.lote_id in (select lote_id from lotes_p))`;

const CON_LOTES = sql`${LOTES_DEL_CICLO}, ${MOVIMIENTOS_DE_LOS_LOTES}`;

/** Lo que salió a otro módulo (Ganadería, por ejemplo) se identifica por el destino del documento. */
const A_OTRO_MODULO = sql`(clase = 'salida_por_consumo' and destino = 'otro_modulo')`;

/** Las clases con papel propio en el balance: la entrada de la cosecha, las ventas, la producción y los traslados. */
const CLASES_CON_PAPEL = sql`'entrada_de_produccion', 'salida_por_venta', 'devolucion_de_venta', 'salida_a_produccion',
  'salida_de_traslado', 'entrada_de_traslado'`;

const OTRAS_SALIDAS = sql`(clase not in (${CLASES_CON_PAPEL}) and not ${A_OTRO_MODULO})`;

const balanceDeProduccion = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}
  select c.codigo as ciclo, cu.nombre as cultivo, a.nombre as articulo, l.codigo as lote,
         lp.cosechado::numeric(16, 4)::text as cosechado, coalesce(-m.vendido, 0)::numeric(16, 4)::text as vendido,
         coalesce(-m.consumido, 0)::numeric(16, 4)::text as consumido, coalesce(-m.a_produccion, 0)::numeric(16, 4)::text as a_produccion,
         coalesce(-m.otras, 0)::numeric(16, 4)::text as otras_salidas, coalesce(m.existencia, 0)::numeric(16, 4)::text as existencia,
         (lp.cosechado + coalesce(m.vendido, 0) + coalesce(m.consumido, 0) + coalesce(m.a_produccion, 0)
            + coalesce(m.otras, 0) - coalesce(m.existencia, 0))::numeric(16, 4)::text as diferencia
    from lotes_p lp
    join cultivos.ciclos c on c.id = lp.ciclo_id
    join cultivos.cultivos cu on cu.id = c.cultivo_id
    join inventarios.articulos a on a.id = lp.articulo_id
    join inventarios.lotes l on l.id = lp.lote_id
    left join (select lote_id, sum(cantidad) as existencia,
                      sum(cantidad) filter (where clase in ('salida_por_venta', 'devolucion_de_venta')) as vendido,
                      sum(cantidad) filter (where ${A_OTRO_MODULO}) as consumido,
                      sum(cantidad) filter (where clase = 'salida_a_produccion') as a_produccion,
                      sum(cantidad) filter (where ${OTRAS_SALIDAS}) as otras
                 from mov_p group by lote_id) m on m.lote_id = lp.lote_id
   order by c.codigo, a.nombre, l.codigo`;

const salidasSinDocumento = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES},
  salidas_p as (
    select m.* from mov_p m cross join p
     where m.fecha between p.desde and p.hasta and m.cantidad < 0 and ${OTRAS_SALIDAS})
  select s.fecha::text as fecha, c.codigo as ciclo, a.nombre as articulo, l.codigo as lote, s.clase,
         coalesce(s.destino, s.causa, '') as motivo, (-s.cantidad)::numeric(16, 4)::text as cantidad, (-s.costo_total)::text as costo
    from salidas_p s
    join lotes_p lp on lp.lote_id = s.lote_id
    join cultivos.ciclos c on c.id = lp.ciclo_id
    join inventarios.articulos a on a.id = s.articulo_id
    join inventarios.lotes l on l.id = s.lote_id
   order by s.fecha, c.codigo`;

const ventasDeControlSinRegularizar = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}
  select v.fecha::text as fecha, coalesce(v.numero_impreso, v.numero::text) as numero, v.nombre_del_cliente as cliente,
         v.total::text as total, coalesce(v.motivo_de_control, '') as motivo, (p.hasta - v.fecha)::text as dias
    from cuentas_por_cobrar.ventas v cross join p
   where v.clase = 'control' and v.estado = 'vigente' and v.fecha < p.hasta and v.fecha >= p.desde
     and exists (select 1 from mov_p m where m.documento_id = v.documento_de_inventario_id)
     and not exists (select 1 from cuentas_por_cobrar.regularizacion_ventas rv
                      where rv.venta_id = v.id and rv.vigente)
   order by v.fecha, v.numero`;

/** El ingreso de cada salida por venta: el total de las líneas del artículo repartido por lo que salió de cada lote. */
const VENTAS_DE_LOS_LOTES = sql`venta_p as (
  select lp.ciclo_id, -m.costo_total as costo,
         (select sum(l.total) from cuentas_por_cobrar.lineas_de_venta l
           where l.venta_id = v.id and l.articulo_id = m.articulo_id)
           * (-m.cantidad) / nullif(t.cantidad, 0) as ingreso
    from mov_p m cross join p
    join lotes_p lp on lp.lote_id = m.lote_id
    join cuentas_por_cobrar.ventas v on v.documento_de_inventario_id = m.documento_id and v.estado = 'vigente'
    join lateral (select sum(-x.cantidad) as cantidad from inventarios.movimientos x
                   where x.documento_id = m.documento_id and x.articulo_id = m.articulo_id and x.vigente) t on true
   where m.clase = 'salida_por_venta' and v.fecha between p.desde and p.hasta)`;

const EXISTENCIA_ESTIMADA = sql`existencia_p as (
  select lp.ciclo_id, sum(coalesce(e.existencia, 0) * lp.valor_de_referencia / nullif(lp.cosechado, 0)) as estimado
    from lotes_p lp
    left join (select lote_id, sum(cantidad) as existencia from mov_p group by 1) e on e.lote_id = lp.lote_id
   group by 1)`;

const rentabilidad = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${VENTAS_DE_LOS_LOTES}, ${EXISTENCIA_ESTIMADA}
  select c.codigo as ciclo, cu.nombre as cultivo, lo.nombre as localidad,
         coalesce(v.ingresos, 0)::numeric(14, 2)::text as ingresos, coalesce(v.costo, 0)::numeric(14, 2)::text as costo_vendido,
         (coalesce(v.ingresos, 0) - coalesce(v.costo, 0))::numeric(14, 2)::text as margen,
         round(coalesce(e.estimado, 0), 2)::text as existencia_estimada,
         coalesce(d.monto, 0)::numeric(14, 2)::text as deterioro
    from (select distinct ciclo_id from lotes_p) x
    join cultivos.ciclos c on c.id = x.ciclo_id
    join cultivos.cultivos cu on cu.id = c.cultivo_id
    join empresas.localidades lo on lo.id = c.localidad_id
    left join (select ciclo_id, round(sum(ingreso), 2) as ingresos, sum(costo) as costo from venta_p group by 1) v
      on v.ciclo_id = c.id
    left join existencia_p e on e.ciclo_id = c.id
    left join (select k.ciclo_id, -sum(k.monto) as monto from cultivos.costos_del_ciclo k, p
                where k.origen = 'deterioro_del_ciclo' and k.fecha <= p.hasta group by 1) d on d.ciclo_id = c.id
   order by c.codigo`;

/** El valor neto de lo cosechado (cantidad × precio de referencia × (1 − costos de venta)) de un renglón. */
const VALOR_NETO = sql`rc.cantidad * coalesce(rc.precio_de_referencia, 0) * (1 - coalesce(rc.costos_de_venta_estimados, 0) / 100)`;

const recibidoTrasElCierre = (filtro: FiltroConParametro) => sql`
  with ${periodoDe(filtro)},
  neto_p as (
    select c.id as cosecha_id, c.ciclo_id, c.fecha, c.anio, c.numero, c.recibida_tras_cierre,
           sum(${VALOR_NETO}) as neto, string_agg(distinct a.nombre, ', ') as articulos,
           string_agg(distinct rc.papel, ', ') as papeles
      from cultivos.cosechas c
      join cultivos.renglones_de_cosecha rc on rc.cosecha_id = c.id
      join inventarios.articulos a on a.id = rc.articulo_id, p
     where c.estado = 'vigente' and c.fecha <= p.hasta
     group by c.id)
  select ci.codigo as ciclo, n.anio::text || '-' || n.numero::text as cosecha, n.fecha::text as fecha,
         n.articulos, n.papeles as papel, round(n.neto, 2)::text as valor_neto,
         round(t.total, 2)::text as valor_del_ciclo, round(100 * n.neto / nullif(t.total, 0), 2)::text as porcentaje,
         case when 100 * n.neto > ${filtro.porcentaje}::numeric * t.total then 'Sí' else 'No' end as pasa_el_umbral
    from neto_p n cross join p
    join cultivos.ciclos ci on ci.id = n.ciclo_id
    join lateral (select sum(x.neto) as total from neto_p x where x.ciclo_id = n.ciclo_id) t on true
   where n.recibida_tras_cierre and n.fecha between p.desde and p.hasta
   order by ci.codigo, n.fecha`;

/** Los reportes que leen Inventarios y Ventas por el lote del ciclo, con la seguridad de bodegas y cajas del usuario. */
export class ConsultasDeReportesDeLotes {
  rentabilidad = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(rentabilidad(filtro));
  balanceDeProduccion = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(balanceDeProduccion(filtro));
  salidasSinDocumento = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(salidasSinDocumento(filtro));
  ventasDeControlSinRegularizar = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> =>
    filasDe(ventasDeControlSinRegularizar(filtro));
  recibidoTrasElCierre = (filtro: FiltroConParametro): Promise<FilaDeReporte[]> =>
    filasDe(recibidoTrasElCierre(filtro));
}
