import { sql } from 'drizzle-orm';
import { loVendido, SE_VE_LA_VENTA } from './lo-vendido.sql.js';

/** El deterioro no mueve el kardex: en la misma fecha, es anterior lo que se registró antes que el cierre. */
const ANTES_DEL_CIERRE = sql`(r.fecha < k.fecha or (r.fecha = k.fecha and r.creado_en < k.creado_en))`;

/**
 * La parte del deterioro de los cierres vigentes del período que es costo de lo vendido, por lote: `vendido` es la de las
 * ventas que el usuario ve y `todo_lo_vendido`, la de todas. Requiere `p` y `lotes_p`.
 */
export const DETERIORO_DEL_LOTE = sql`deterioro_del_lote_p as (
  select ciclo_id, lote_id, coalesce(round(sum(monto) filter (where se_ve), 2), 0) as vendido,
         coalesce(round(sum(monto), 2), 0) as todo_lo_vendido
    from (select k.ciclo_id, e.lote_id, ${SE_VE_LA_VENTA} as se_ve,
                 ${loVendido({ monto: sql`ds.monto`, lote: sql`e.lote_id`, antes: ANTES_DEL_CIERRE })} as monto
            from cultivos.cierres_de_ciclo k cross join p
            join cultivos.deterioro_por_salida ds on ds.cierre_id = k.id
            join inventarios.movimientos e on e.id = ds.movimiento_de_entrada_id
            join inventarios.movimientos s on s.id = ds.movimiento_de_salida_id and s.vigente
            join inventarios.documentos d on d.id = s.documento_id and d.estado = 'vigente'
           where k.estado = 'vigente' and k.fecha between p.desde and p.hasta
             and k.ciclo_id in (select ciclo_id from lotes_p)) x
   group by 1, 2)`;
