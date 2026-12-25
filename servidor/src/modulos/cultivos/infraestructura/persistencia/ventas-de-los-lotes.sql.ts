import { sql } from 'drizzle-orm';

/** Las salidas por venta vigentes y las que una anulación quitó del kardex sin que la mercadería volviera. */
const SALIDAS_DE_VENTA = sql`salidas_de_venta_p as (
  select movimiento_id, lote_id, documento_id, articulo_id, fecha, cantidad, costo_total, true as vigente
    from mov_p where clase = 'salida_por_venta'
  union all
  select m.id, m.lote_id, m.documento_id, m.articulo_id, m.fecha, m.cantidad, m.costo_total, m.vigente
    from (select distinct l.documento_de_inventario_id as documento_id
            from cuentas_por_cobrar.lineas_de_venta l join cuentas_por_cobrar.ventas v on v.id = l.venta_id
           where v.estado = 'anulada' and v.destino_de_la_mercaderia <> 'volvio') a
    join inventarios.documentos d on d.id = a.documento_id and d.estado <> 'vigente'
    join inventarios.movimientos m on m.documento_id = d.id, p
   where m.fecha <= p.hasta and m.lote_id in (select lote_id from lotes_p))`;

/** Lo de la salida `s` que al anular la venta todavía no se había devuelto. */
const SIN_DEVOLVER = sql`cross join lateral (
  select s.cantidad - coalesce(sum(r.cantidad), 0) as queda from mov_p r
   where r.clase = 'devolucion_de_venta' and r.movimiento_de_origen_id = s.movimiento_id
     and r.fecha <= s.fecha_de_anulacion) q`;

/** Lo que suma o resta en el período: la entrega, cada devolución y, de una venta anulada, lo que no se devolvió. */
const VENTAS_DEL_PERIODO = sql`venta_p as (
    select s.ciclo_id, s.lote_id, s.ingreso, s.costo from salida_p s cross join p
     where s.fecha_de_salida between p.desde and p.hasta
    union all
    select s.ciclo_id, s.lote_id, -s.ingreso * d.cantidad / s.cantidad, -s.costo * d.cantidad / s.cantidad
      from mov_p d cross join p join salida_p s on s.movimiento_id = d.movimiento_de_origen_id
     where d.clase = 'devolucion_de_venta' and d.fecha between p.desde and p.hasta
    union all
    select s.ciclo_id, s.lote_id, -s.ingreso * q.queda / s.cantidad, -s.costo * q.queda / s.cantidad
      from salida_p s cross join p ${SIN_DEVOLVER}
     where s.fecha_de_anulacion between p.desde and p.hasta)`;

/**
 * El ingreso de lo vendido de los lotes del ciclo, en quetzales y sin IVA, con la misma regla de Ventas y cobros:
 * - `general` y línea `gravada`: `round(total ÷ (1 + tasa), 2)` por línea, como el Libro de ventas; la tasa es la de
 *   ley (`libro-de-compras.iva.tasa`), no una de Cultivos. El régimen es el copiado en la venta, no el actual.
 * - Con factura que no lleva IVA (pequeño contribuyente, agropecuario o primario pecuario), aunque el mes esté en
 *   régimen general: el total, como la dejó el Libro de ventas.
 * - `general` y línea `exenta`: el total. Pequeño contribuyente, agropecuario, primario, pecuario, no afiliado o sin
 *   régimen: el total (la cuota es un gasto, no se separa del precio).
 * - Se multiplica por el tipo de cambio de la venta. La retención de IVA del comprador no rebaja el ingreso.
 * Cada línea de venta guarda el documento con el que salió (al vender, al entregar o desde «Por descargar»): la salida
 * toma del total de las líneas de su documento y artículo la parte de lo que salió de cada lote, y el ingreso y el costo
 * entran juntos con la fecha de la salida. Lo pendiente de descargar no se estima. Una devolución
 * resta, en la fecha de la devolución, esa misma parte de su salida (ingreso y costo de la salida, no del día).
 * Una venta anulada después sigue contando en su entrega y resta en la fecha de su anulación lo que no se haya devuelto
 * (Ventas y cobros, CXC-4, punto 10), también si la anulación quitó su salida porque la mercadería no volvió. La
 * excepción: si volvió con el mes abierto en Inventarios, la salida queda anulada y salen juntos ingreso y costo de la
 * entrega. Requiere `p`, `lotes_p` y `mov_p` (`CON_LOTES`).
 */
export const ventasDeLosLotes = (tasaDeIva: string) => sql`
  ${SALIDAS_DE_VENTA},
  neto_p as (
    select l.documento_de_inventario_id as documento_id, l.articulo_id, v.fecha_de_anulacion,
           sum(case when v.regimen_iva = 'general' and l.clase_fiscal = 'gravada'
                         and coalesce(c.tipo_dte, 'FACT') in ('FACT', 'FCAM')
                    then round(l.total / (1 + ${tasaDeIva}::numeric / 100), 2) else l.total end
               * v.tipo_de_cambio) as neto
      from cuentas_por_cobrar.lineas_de_venta l join cuentas_por_cobrar.ventas v on v.id = l.venta_id
      left join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
     where l.documento_de_inventario_id in (select documento_id from salidas_de_venta_p)
     group by l.documento_de_inventario_id, l.articulo_id, v.fecha_de_anulacion),
  salida_p as (
    select m.movimiento_id, m.lote_id, lp.ciclo_id, m.fecha as fecha_de_salida, -m.cantidad as cantidad,
           -m.costo_total as costo, n.neto * (-m.cantidad) / nullif(t.cantidad, 0) as ingreso, n.fecha_de_anulacion
      from salidas_de_venta_p m
      join lotes_p lp on lp.lote_id = m.lote_id
      join neto_p n on n.documento_id = m.documento_id and n.articulo_id = m.articulo_id
      join lateral (select sum(-x.cantidad) as cantidad from inventarios.movimientos x
                     where x.documento_id = m.documento_id and x.articulo_id = m.articulo_id
                       and x.vigente = m.vigente) t on true),
  ${VENTAS_DEL_PERIODO}`;
