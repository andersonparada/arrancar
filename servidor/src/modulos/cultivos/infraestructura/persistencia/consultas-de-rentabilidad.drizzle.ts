import { sql } from 'drizzle-orm';
import type { FilaDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroDeRentabilidad } from '../../aplicacion/puertos/reportes.js';
import { filasDe, ORIGENES_DE_CARGO_SQL, periodoDe } from './lectura-de-reportes.js';
import { CON_LOTES } from './lotes-del-ciclo.sql.js';
import { ventasDeLosLotes } from './ventas-de-los-lotes.sql.js';

const EXISTENCIA_ESTIMADA = sql`existencia_p as (
  select lp.ciclo_id, sum(coalesce(e.existencia, 0) * lp.valor_de_referencia / nullif(lp.cosechado, 0)) as estimado
    from lotes_p lp
    left join (select lote_id, sum(cantidad) as existencia from mov_p group by 1) e on e.lote_id = lp.lote_id
   group by 1)`;

const rentabilidad = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${EXISTENCIA_ESTIMADA}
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

/** De qué parcelas salió cada lote: lo cosechado de cada una (sin parcela, la fila lleva la parcela en nulo). */
const PESO_DEL_LOTE = sql`peso_del_lote_p as (
  select rc.lote_id, c.parcela_id, sum(rc.cantidad) as cantidad,
         sum(sum(rc.cantidad)) over (partition by rc.lote_id) as total
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.lote_id is not null and c.fecha <= p.hasta
   group by 1, 2)`;

/** La superficie sembrada de cada parcela y su parte del ciclo: con ella se reparte lo que no trae parcela. */
const SUPERFICIE_DEL_CICLO = sql`area_p as (
  select pc.ciclo_id, pc.parcela_id, pc.area_sembrada_m_2 as m2,
         pc.area_sembrada_m_2 / sum(pc.area_sembrada_m_2) over (partition by pc.ciclo_id) as parte
    from cultivos.parcelas_de_ciclos pc where pc.ciclo_id in (select ciclo_id from lotes_p))`;

/** El ingreso de cada parcela: por la parcela de la cosecha del lote o, si no se sabe, repartido por superficie. */
const INGRESO_POR_PARCELA = sql`ingreso_p as (
  select v.ciclo_id, coalesce(w.parcela_id, a.parcela_id) as parcela_id,
         sum(v.ingreso * w.cantidad / w.total * coalesce(a.parte, 1)) as ingreso, bool_or(w.parcela_id is null) as repartido
    from venta_p v
    join peso_del_lote_p w on w.lote_id = v.lote_id
    left join area_p a on w.parcela_id is null and a.ciclo_id = v.ciclo_id
   group by 1, 2)`;

/** El costo real del ciclo: directo a la parcela cuando el origen la trae, el resto sin parcela. */
const COSTO_POR_PARCELA = sql`costo_p as (
  select k.ciclo_id, k.parcela_id, sum(k.monto) as monto
    from cultivos.costos_del_ciclo k, p
   where k.origen in (${ORIGENES_DE_CARGO_SQL}) and k.fecha_del_hecho <= p.hasta
     and k.ciclo_id in (select ciclo_id from lotes_p)
   group by 1, 2)`;

const MARCA_DE_REPARTO = sql`concat_ws('; ',
  case when i.repartido then 'Ingreso repartido por superficie' end,
  case when coalesce(r.monto, 0) <> 0 then 'Costo repartido por superficie' end)`;

const rentabilidadPorParcela = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${PESO_DEL_LOTE},
  ${SUPERFICIE_DEL_CICLO}, ${INGRESO_POR_PARCELA}, ${COSTO_POR_PARCELA}
  select ci.codigo as ciclo, pa.codigo as parcela, round(a.m2 / ${filtro.unidad.m2PorUnidad}::numeric, 4)::text as superficie,
         round(coalesce(i.ingreso, 0), 2)::text as ingresos, round(coalesce(d.monto, 0), 2)::text as costo_directo,
         round(coalesce(r.monto, 0) * a.parte, 2)::text as costo_repartido,
         round(coalesce(i.ingreso, 0) - coalesce(d.monto, 0) - coalesce(r.monto, 0) * a.parte, 2)::text as resultado,
         ${MARCA_DE_REPARTO} as marca
    from area_p a
    join cultivos.ciclos ci on ci.id = a.ciclo_id
    join parcelas.parcelas pa on pa.id = a.parcela_id
    left join ingreso_p i on i.ciclo_id = a.ciclo_id and i.parcela_id = a.parcela_id
    left join costo_p d on d.ciclo_id = a.ciclo_id and d.parcela_id = a.parcela_id
    left join (select ciclo_id, sum(monto) as monto from costo_p where parcela_id is null group by 1) r
      on r.ciclo_id = a.ciclo_id
   order by ci.codigo, pa.codigo`;

/** La rentabilidad de lo vendido de los lotes del ciclo, por ciclo y por parcela, con la seguridad de bodegas y cajas. */
export class ConsultasDeRentabilidad {
  rentabilidad = (filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]> => filasDe(rentabilidad(filtro));
  rentabilidadPorParcela = (filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]> =>
    filasDe(rentabilidadPorParcela(filtro));
}
