import { sql, type SQL } from 'drizzle-orm';
import { DETERIORO_DEL_LOTE } from './deterioro-del-lote.sql.js';
import { loVendido, SE_VE_LA_VENTA } from './lo-vendido.sql.js';

/** Los movimientos de valor del cierre vigente fechado en el período, con la entrada de cosecha que ajustan. */
const AJUSTES = sql`ajuste_p as (
  select k.ciclo_id, a.id as ajuste_id, a.documento_id, a.monto_a_resultados as monto, a.fecha, a.orden_del_dia,
         a.secuencia, e.id as entrada_id, e.lote_id
    from cultivos.cierres_de_ciclo k cross join p
    join inventarios.movimientos a
      on a.documento_id in (k.documento_adicional_id, k.documento_de_rebaja_id) and a.vigente
    join inventarios.movimientos e on e.id = a.movimiento_de_origen_id
   where k.estado = 'vigente' and k.fecha between p.desde and p.hasta
     and k.ciclo_id in (select ciclo_id from lotes_p))`;

/** Del kardex, lo devuelto antes del ajuste. */
const ANTES_DEL_AJUSTE = sql`(r.fecha, r.orden_del_dia, r.secuencia) < (j.fecha, j.orden_del_dia, j.secuencia)`;

/** Lo que a cada salida le tocó del ajuste: el mismo reparto que usa Inventarios (`repartos_por_salida`). */
const SALIDAS = sql`salida_del_ajuste_p as (
  select j.ajuste_id, ${loVendido({ monto: sql`rs.monto`, lote: sql`j.lote_id`, antes: ANTES_DEL_AJUSTE })} as vendido,
         ${SE_VE_LA_VENTA} as se_ve
    from ajuste_p j
    join inventarios.repartos_por_salida rs
      on rs.documento_id = j.documento_id and rs.movimiento_de_entrada_id = j.entrada_id
    join inventarios.movimientos s on s.id = rs.movimiento_de_salida_id and s.vigente
    join inventarios.documentos d on d.id = s.documento_id and d.estado = 'vigente')`;

/**
 * Lo que el ajuste del cierre mandó a resultados, por lote: lo de las ventas que el usuario ve, y lo que no es de
 * ninguna venta. Lo de una venta que no ve no se suma en ninguna de las dos.
 */
const AJUSTE_DEL_LOTE = sql`ajuste_del_lote_p as (
  select ciclo_id, lote_id, sum(vendido) as vendido, sum(otras) as otras
    from (select j.ciclo_id, j.lote_id,
                 coalesce(round(sum(s.vendido) filter (where s.se_ve), 2), 0) as vendido,
                 j.monto - coalesce(round(sum(s.vendido), 2), 0) as otras
            from ajuste_p j left join salida_del_ajuste_p s on s.ajuste_id = j.ajuste_id
           group by j.ciclo_id, j.lote_id, j.ajuste_id, j.monto) x
   group by 1, 2)`;

/** El ajuste del cierre y el deterioro de lo vendido, por lote; requiere `p` y `lotes_p`. */
export const AJUSTE_DEL_CIERRE = sql`${AJUSTES}, ${SALIDAS}, ${AJUSTE_DEL_LOTE}, ${DETERIORO_DEL_LOTE}`;

/** Si el ciclo `id` tiene un ajuste de cierre en el período; se sabe por el cierre, aunque no se vean sus documentos. */
export const conAjusteEnElPeriodo = (id: SQL) => sql`exists (select 1 from cultivos.cierres_de_ciclo k, p
  where k.ciclo_id = ${id} and k.estado = 'vigente' and k.fecha between p.desde and p.hasta
    and (coalesce(k.documento_adicional_id, k.documento_de_rebaja_id) is not null or k.deterioro > 0))`;

/** «Costo provisional»: el ciclo `id` vendió o le devolvieron en el período y no tiene cierre vigente hasta `hasta`. */
export const esCostoProvisional = (id: SQL) => sql`(exists (select 1 from venta_p q where q.ciclo_id = ${id})
  and not exists (select 1 from cultivos.cierres_de_ciclo k, p
                   where k.ciclo_id = ${id} and k.estado = 'vigente' and k.fecha <= p.hasta))`;
