import { sql, type SQL } from 'drizzle-orm';

/** Los movimientos de valor del cierre vigente fechado en el período, con la entrada de cosecha que ajustan. */
const AJUSTES = sql`ajuste_p as (
  select k.ciclo_id, a.id as ajuste_id, a.monto_a_resultados as monto, a.fecha, a.orden_del_dia, a.secuencia,
         e.id as entrada_id, e.lote_id, e.articulo_id, e.fecha as fecha_de_entrada,
         e.orden_del_dia as orden_de_entrada, e.secuencia as secuencia_de_entrada,
         coalesce((select m.metodo from inventarios.metodos_de_costeo m where m.desde <= e.fecha
                    order by m.desde desc limit 1) = 'peps', false)
           and not exists (select 1 from inventarios.metodos_de_costeo m
                            where m.desde > e.fecha and m.desde <= a.fecha and m.metodo <> 'peps') as es_peps
    from cultivos.cierres_de_ciclo k cross join p
    join inventarios.movimientos a
      on a.documento_id in (k.documento_adicional_id, k.documento_de_rebaja_id) and a.vigente
    join inventarios.movimientos e on e.id = a.movimiento_de_origen_id
   where k.estado = 'vigente' and k.fecha between p.desde and p.hasta
     and k.ciclo_id in (select ciclo_id from lotes_p))`;

/** Lo devuelto de una venta antes del ajuste, en el orden del kardex. */
const DEVUELTO = sql`coalesce((select sum(r.cantidad) from inventarios.movimientos r
    join inventarios.documentos dr on dr.id = r.documento_id and dr.clase = 'devolucion_de_venta'
   where r.vigente and r.movimiento_de_origen_id = s.id
     and (r.fecha, r.orden_del_dia, r.secuencia) < (j.fecha, j.orden_del_dia, j.secuencia)), 0)`;

/**
 * Las salidas del artículo entre la entrada ajustada y el ajuste (los traslados no son salidas; las posteriores ya llevan
 * el costo final). Con PEPS, solo lo que cada una consumió de la capa de esa entrada.
 */
const SALIDAS = sql`salida_del_ajuste_p as (
  select j.ajuste_id, u.usado,
         case when d.clase = 'salida_por_venta' and s.lote_id = j.lote_id
              then u.usado * (1 - ${DEVUELTO} / -s.cantidad) else 0 end as vendido,
         exists (select 1 from cuentas_por_cobrar.lineas_de_venta l
                   join cuentas_por_cobrar.ventas v on v.id = l.venta_id
                  where l.documento_de_inventario_id = s.documento_id and v.estado = 'vigente') as se_ve
    from ajuste_p j
    join inventarios.movimientos s on s.articulo_id = j.articulo_id and s.vigente and s.tipo = 'salida'
     and (s.fecha, s.orden_del_dia, s.secuencia)
         > (j.fecha_de_entrada, j.orden_de_entrada, j.secuencia_de_entrada)
     and (s.fecha, s.orden_del_dia, s.secuencia) < (j.fecha, j.orden_del_dia, j.secuencia)
    join inventarios.documentos d on d.id = s.documento_id and d.estado = 'vigente'
    cross join lateral (select case when not j.es_peps then -s.cantidad else coalesce((
           select sum(c.cantidad) from inventarios.consumos_de_capas c join inventarios.capas ca on ca.id = c.capa_id
            where c.movimiento_de_salida_id = s.id and ca.movimiento_de_entrada_id = j.entrada_id), 0)
         end as usado) u)`;

/** La parte del ajuste que toca a las ventas que cumplen la condición; sin salidas en el divisor, nada. */
const parteDeVentas = (condicion: SQL) =>
  sql`coalesce(round(j.monto * sum(s.vendido) filter (where ${condicion}) / nullif(sum(s.usado), 0), 2), 0)`;

/**
 * Lo que el ajuste del cierre mandó a resultados, repartido por cantidad entre lo vendido del lote y las demás salidas,
 * por lote. Lo de una venta que el usuario no ve no se suma en ninguna de las dos.
 */
const AJUSTE_DEL_LOTE = sql`ajuste_del_lote_p as (
  select ciclo_id, lote_id, sum(vendido) as vendido, sum(otras) as otras
    from (select j.ciclo_id, j.lote_id, ${parteDeVentas(sql`s.se_ve`)} as vendido,
                 j.monto - ${parteDeVentas(sql`true`)} as otras
            from ajuste_p j left join salida_del_ajuste_p s on s.ajuste_id = j.ajuste_id
           group by j.ciclo_id, j.lote_id, j.ajuste_id, j.monto) x
   group by 1, 2)`;

/** El ajuste del cierre por lote; requiere `p` y `lotes_p`. */
export const AJUSTE_DEL_CIERRE = sql`${AJUSTES}, ${SALIDAS}, ${AJUSTE_DEL_LOTE}`;

/** Si el ciclo `id` tiene un ajuste de cierre en el período; se sabe por el cierre, aunque no se vean sus documentos. */
export const conAjusteEnElPeriodo = (id: SQL) => sql`exists (select 1 from cultivos.cierres_de_ciclo k, p
  where k.ciclo_id = ${id} and k.estado = 'vigente' and k.fecha between p.desde and p.hasta
    and coalesce(k.documento_adicional_id, k.documento_de_rebaja_id) is not null)`;

/** «Costo provisional»: el ciclo `id` vendió o le devolvieron en el período y no tiene cierre vigente hasta `hasta`. */
export const esCostoProvisional = (id: SQL) => sql`(exists (select 1 from venta_p q where q.ciclo_id = ${id})
  and not exists (select 1 from cultivos.cierres_de_ciclo k, p
                   where k.ciclo_id = ${id} and k.estado = 'vigente' and k.fecha <= p.hasta))`;
