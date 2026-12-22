import { sql } from 'drizzle-orm';

/** Los lotes que las cosechas vigentes metieron a Inventarios, con lo cosechado y su valor de referencia. */
const LOTES_DEL_CICLO = sql`lotes_p as (
  select c.ciclo_id, rc.lote_id, rc.articulo_id, sum(rc.cantidad) as cosechado,
         sum(rc.cantidad * coalesce(rc.precio_de_referencia, 0)) as valor_de_referencia
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.lote_id is not null and c.fecha <= p.hasta
   group by 1, 2, 3)`;

/** Todo lo que pasó con esos lotes en Inventarios (con la seguridad de bodegas del usuario por los documentos). */
const MOVIMIENTOS_DE_LOS_LOTES = sql`mov_p as (
  select m.id as movimiento_id, m.movimiento_de_origen_id, m.lote_id, m.documento_id, m.articulo_id, m.fecha, m.cantidad,
         m.costo_total, d.clase, d.destino, d.causa
    from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id, p
   where m.vigente and d.estado = 'vigente' and m.fecha <= p.hasta and m.lote_id in (select lote_id from lotes_p))`;

/** Los lotes de los ciclos y sus movimientos; los reportes de lotes parten de aquí (requiere la parte `p` del período). */
export const CON_LOTES = sql`${LOTES_DEL_CICLO}, ${MOVIMIENTOS_DE_LOS_LOTES}`;

/** Lo que salió a otro módulo (Ganadería, por ejemplo) se identifica por el destino del documento. */
export const A_OTRO_MODULO = sql`(clase = 'salida_por_consumo' and destino = 'otro_modulo')`;

/** Las clases con papel propio en el balance: la entrada de la cosecha, las ventas, la producción y los traslados. */
const CLASES_CON_PAPEL = sql`'entrada_de_produccion', 'salida_por_venta', 'devolucion_de_venta', 'salida_a_produccion',
  'salida_de_traslado', 'entrada_de_traslado'`;

/** Las salidas sin papel propio: ni venta, ni producción, ni traslado, ni consumo de otro módulo. */
export const OTRAS_SALIDAS = sql`(clase not in (${CLASES_CON_PAPEL}) and not ${A_OTRO_MODULO})`;
