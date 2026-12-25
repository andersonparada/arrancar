import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroConParametro, VentasPorDescargar } from '../../aplicacion/puertos/reportes.js';
import { filasDe, periodoDe } from './lectura-de-reportes.js';
import { A_OTRO_MODULO, CON_LOTES, OTRAS_SALIDAS } from './lotes-del-ciclo.sql.js';

const balanceDeProduccion = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}
  select c.codigo as ciclo, cu.nombre as cultivo, a.nombre as articulo, l.codigo as lote,
         lp.cosechado::numeric(16, 4)::text as cosechado, coalesce(-m.vendido, 0)::numeric(16, 4)::text as vendido,
         coalesce(-m.consumido, 0)::numeric(16, 4)::text as consumido, coalesce(-m.a_produccion, 0)::numeric(16, 4)::text as a_produccion,
         coalesce(-m.otras, 0)::numeric(16, 4)::text as otras_salidas,
         coalesce(e.en_bodegas, 0)::numeric(16, 4)::text as existencia,
         coalesce(e.en_transito, 0)::numeric(16, 4)::text as en_transito,
         (lp.cosechado + coalesce(m.vendido, 0) + coalesce(m.consumido, 0) + coalesce(m.a_produccion, 0)
            + coalesce(m.otras, 0) - coalesce(e.en_bodegas, 0)
            - coalesce(e.en_transito, 0))::numeric(16, 4)::text as diferencia
    from lotes_p lp
    join cultivos.ciclos c on c.id = lp.ciclo_id
    join cultivos.cultivos cu on cu.id = c.cultivo_id
    join inventarios.articulos a on a.id = lp.articulo_id
    join inventarios.lotes l on l.id = lp.lote_id
    left join existencia_p e on e.lote_id = lp.lote_id
    left join (select lote_id,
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
  select v.fecha_de_entrega::text as fecha, coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', v.numero::text) as numero, v.nombre_del_cliente as cliente,
         v.total::text as total, coalesce(v.motivo_de_control, '') as motivo, (p.hasta - v.fecha_de_entrega)::text as dias
    from cuentas_por_cobrar.ventas v cross join p
   where v.clase = 'control' and v.estado = 'vigente' and v.fecha_de_entrega < p.hasta and v.fecha_de_entrega >= p.desde
     and exists (select 1 from cuentas_por_cobrar.lineas_de_venta l
                   join mov_p m on m.documento_id = l.documento_de_inventario_id
                  where l.venta_id = v.id)
     and not exists (select 1 from cuentas_por_cobrar.regularizacion_ventas rv
                      where rv.venta_id = v.id and rv.vigente)
   order by v.fecha_de_entrega, v.numero`;

/**
 * Las ventas que todavía no salen del inventario y que, al salir, entrarán en estos reportes: las reconoce por el lote
 * guardado en la línea o, si no tiene, por el artículo. Con el filtro de ciclo, solo los lotes y artículos de él.
 * Cuenta solo las cajas que el usuario ve.
 */
const ventasPorDescargar = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES},
  lotes_del_filtro as (
    select lote_id, articulo_id from lotes_p
    ${filtro.cicloId === undefined ? sql`` : sql`where ciclo_id = ${filtro.cicloId}::uuid`}),
  pendiente_p as (
    select v.id, l.total * v.tipo_de_cambio as monto
      from cuentas_por_cobrar.lineas_de_venta l
      join cuentas_por_cobrar.ventas v on v.id = l.venta_id cross join p
     where v.estado = 'vigente' and l.estado_de_descarga = 'pendiente'
       and v.fecha_de_entrega between p.desde and p.hasta
       and case when exists (select 1 from cuentas_por_cobrar.lotes_de_linea_de_venta t where t.linea_id = l.id)
                then exists (select 1 from cuentas_por_cobrar.lotes_de_linea_de_venta t
                               join lotes_del_filtro lp on lp.lote_id = t.lote_id where t.linea_id = l.id)
                else l.articulo_id in (select articulo_id from lotes_del_filtro) end)
  select count(distinct id)::text as ventas, coalesce(round(sum(monto), 2), 0)::text as total from pendiente_p`;

/** Los ciclos que siguen abiertos a `hasta` con ventas de sus lotes en el período: su costo provisional ya salió. */
const ciclosAbiertosConCosechaVendida = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES},
  vendido_p as (
    select lp.ciclo_id, sum(-m.cantidad) as cantidad, sum(-m.costo_total) as costo
      from mov_p m cross join p join lotes_p lp on lp.lote_id = m.lote_id
     where m.clase in ('salida_por_venta', 'devolucion_de_venta') and m.fecha between p.desde and p.hasta
     group by 1
    having count(*) filter (where m.clase = 'salida_por_venta') > 0)
  select ci.codigo as ciclo, (select count(*) from cultivos.parcelas_de_ciclos pc where pc.ciclo_id = ci.id)::text as parcelas,
         (select max(co.fecha) from cultivos.cosechas co where co.ciclo_id = ci.id and co.estado = 'vigente'
             and co.fecha <= p.hasta)::text as ultima_cosecha,
         round(v.cantidad, 4)::text as vendido, round(v.costo, 2)::text as costo_provisional,
         'Ciclo abierto con cosecha vendida: la diferencia del cierre caerá en el ejercicio siguiente' as aviso
    from vendido_p v cross join p
    join cultivos.ciclos ci on ci.id = v.ciclo_id
   where ci.estado <> 'anulado' and (ci.fecha_de_cierre is null or ci.fecha_de_cierre > p.hasta)
   order by ci.codigo`;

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
  select ci.codigo as ciclo, case when n.anio = 0 then n.numero::text else n.anio::text || '-' || n.numero::text end as cosecha, n.fecha::text as fecha,
         n.articulos, n.papeles as papel, round(n.neto, 2)::text as valor_neto,
         round(t.total, 2)::text as valor_del_ciclo, round(100 * n.neto / nullif(t.total, 0), 2)::text as porcentaje,
         case when 100 * n.neto > ${filtro.porcentaje}::numeric * t.total then 'Sí' else 'No' end as pasa_el_umbral
    from neto_p n cross join p
    join cultivos.ciclos ci on ci.id = n.ciclo_id
    join lateral (select sum(x.neto) as total from neto_p x where x.ciclo_id = n.ciclo_id) t on true
   where n.recibida_tras_cierre and n.fecha between p.desde and p.hasta
   order by ci.codigo, n.fecha`;

/** Los reportes que leen Inventarios por el lote del ciclo, con la seguridad de bodegas del usuario. */
export class ConsultasDeReportesDeLotes {
  balanceDeProduccion = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(balanceDeProduccion(filtro));
  salidasSinDocumento = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(salidasSinDocumento(filtro));
  ventasDeControlSinRegularizar = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> =>
    filasDe(ventasDeControlSinRegularizar(filtro));
  ventasPorDescargar = async (filtro: FiltroDeReporte): Promise<VentasPorDescargar> => {
    const [fila] = await filasDe(ventasPorDescargar(filtro));
    return { ventas: Number(fila?.ventas ?? 0), total: String(fila?.total ?? '0') };
  };
  ciclosAbiertosConCosechaVendida = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> =>
    filasDe(ciclosAbiertosConCosechaVendida(filtro));
  recibidoTrasElCierre = (filtro: FiltroConParametro): Promise<FilaDeReporte[]> =>
    filasDe(recibidoTrasElCierre(filtro));
}
