import { sql } from 'drizzle-orm';

/**
 * El ingreso de lo vendido de los lotes del ciclo, en quetzales y sin IVA, con la misma regla de Ventas y cobros:
 * - `general` y línea `gravada`: `round(total ÷ (1 + tasa), 2)` por línea, como el Libro de ventas; la tasa es la de
 *   ley (`libro-de-compras.iva.tasa`), no una de Cultivos. El régimen es el copiado en la venta, no el actual.
 * - `general` y línea `exenta`: el total. Pequeño contribuyente, agropecuario, primario, pecuario, no afiliado o sin
 *   régimen: el total (la cuota es un gasto, no se separa del precio).
 * - Se multiplica por el tipo de cambio de la venta. La retención de IVA del comprador no rebaja el ingreso.
 * Una salida por venta toma del total de las líneas de su artículo la parte de lo que salió de cada lote. Una devolución
 * resta, en la fecha de la devolución, esa misma parte de su salida (ingreso y costo de la salida, no del día).
 * Las ventas anuladas quedan fuera. Requiere `p`, `lotes_p` y `mov_p` (`CON_LOTES`).
 */
export const ventasDeLosLotes = (tasaDeIva: string) => sql`
  neto_p as (
    select l.venta_id, l.articulo_id,
           sum(case when v.regimen_iva = 'general' and l.clase_fiscal = 'gravada'
                    then round(l.total / (1 + ${tasaDeIva}::numeric / 100), 2) else l.total end) * v.tipo_de_cambio as neto
      from cuentas_por_cobrar.lineas_de_venta l join cuentas_por_cobrar.ventas v on v.id = l.venta_id
     where v.estado = 'vigente' and v.documento_de_inventario_id in (select documento_id from mov_p)
     group by l.venta_id, l.articulo_id, v.tipo_de_cambio),
  salida_p as (
    select m.movimiento_id, m.lote_id, lp.ciclo_id, v.fecha_de_entrega as fecha_de_venta, -m.cantidad as cantidad,
           -m.costo_total as costo, coalesce(n.neto, 0) * (-m.cantidad) / nullif(t.cantidad, 0) as ingreso
      from mov_p m
      join lotes_p lp on lp.lote_id = m.lote_id
      join cuentas_por_cobrar.ventas v on v.documento_de_inventario_id = m.documento_id and v.estado = 'vigente'
      left join neto_p n on n.venta_id = v.id and n.articulo_id = m.articulo_id
      join lateral (select sum(-x.cantidad) as cantidad from inventarios.movimientos x
                     where x.documento_id = m.documento_id and x.articulo_id = m.articulo_id and x.vigente) t on true
     where m.clase = 'salida_por_venta'),
  venta_p as (
    select s.ciclo_id, s.lote_id, s.ingreso, s.costo from salida_p s cross join p
     where s.fecha_de_venta between p.desde and p.hasta
    union all
    select s.ciclo_id, s.lote_id, -s.ingreso * d.cantidad / s.cantidad, -s.costo * d.cantidad / s.cantidad
      from mov_p d cross join p join salida_p s on s.movimiento_id = d.movimiento_de_origen_id
     where d.clase = 'devolucion_de_venta' and d.fecha between p.desde and p.hasta)`;
