import { sql } from 'drizzle-orm';
import { ORIGENES_DE_CARGO_SQL } from './lectura-de-reportes.js';

/**
 * Lo que «Deterioro posible» (§3.6) necesita de cada ciclo, a la fecha `p.hasta`: lo gastado, las pérdidas vigentes por
 * su monto guardado, lo trasladado a Activos fijos, el presupuesto (total y de los meses posteriores) y el valor neto de
 * lo que se espera cosechar (producción esperada × precio de referencia del principal del destino del ciclo, o el que no
 * tiene destino × (1 − costos de venta)); nulo sin producción esperada o sin precio. La fórmula está en el dominio
 * (`deterioroPosible`). Trae además el deterioro que midió el cierre vigente a esa fecha (nulo sin cierre).
 */
export const BASE_DEL_DETERIORO = sql`deterioro_p as (
  select ci.id as ciclo_id, re.monto::numeric(14, 2)::text as gastado, pe.monto::numeric(14, 2)::text as perdidas,
         tr.monto::numeric(14, 2)::text as trasladado, tp.total::numeric(14, 2)::text as presupuesto_total,
         tp.posterior::numeric(14, 2)::text as presupuesto_posterior,
         round(ci.produccion_esperada * pp.precio * (1 - coalesce(pp.costos, 0) / 100), 2)::text as valor_neto,
         case when pe.cuantas > 0 then 'si' else 'no' end as con_perdidas,
         case when ci.fecha_de_cierre is null or ci.fecha_de_cierre > p.hasta then 'si' else 'no' end as sin_cerrar,
         (select c.deterioro::text from cultivos.cierres_de_ciclo c
           where c.ciclo_id = ci.id and c.estado = 'vigente' and c.fecha <= p.hasta) as deterioro_del_cierre
    from cultivos.ciclos ci cross join p
    left join lateral (select coalesce(sum(k.monto), 0) as monto from cultivos.costos_del_ciclo k
                        where k.ciclo_id = ci.id and k.origen in (${ORIGENES_DE_CARGO_SQL})
                          and k.fecha_del_hecho <= p.hasta) re on true
    left join lateral (select coalesce(sum(x.monto), 0) as monto, count(*) as cuantas from cultivos.perdidas x
                        where x.ciclo_id = ci.id and x.estado = 'vigente' and x.fecha <= p.hasta) pe on true
    left join lateral (select coalesce(-sum(k.monto), 0) as monto from cultivos.costos_del_ciclo k
                        where k.ciclo_id = ci.id and k.origen = 'traslado_a_activo' and k.fecha <= p.hasta) tr on true
    left join lateral (select coalesce(sum(r.monto), 0) as total,
                              coalesce(sum(r.monto) filter (where r.mes > p.hasta), 0) as posterior
                         from cultivos.renglones_de_presupuesto r where r.ciclo_id = ci.id) tp on true
    left join lateral (select x.precio_de_referencia as precio, x.costos_de_venta_estimados as costos
                         from cultivos.productos_de_cultivo x
                        where x.cultivo_id = ci.cultivo_id and x.papel = 'principal'
                          and (x.destino_id = ci.destino_id or x.destino_id is null)
                        order by (x.destino_id is null) limit 1) pp on true
   where ci.estado <> 'anulado')`;

/** Las columnas de `deterioro_p d` que cada consulta entrega al caso de uso. */
export const COLUMNAS_DEL_DETERIORO = sql`d.gastado, d.perdidas, d.trasladado, d.presupuesto_total,
  d.presupuesto_posterior, d.valor_neto, d.con_perdidas, d.sin_cerrar, d.deterioro_del_cierre`;
