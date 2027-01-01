import { sql, type SQL } from 'drizzle-orm';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';

/**
 * Lo que un flete, una rebaja o una puesta al día le cambia a lo que ya salió: no toca el costo de la salida en el
 * kardex, sino `monto_a_resultados` y `repartos_por_salida`, por la fecha del documento de costo.
 */

const DE_VENTA = sql`('salida_por_venta', 'devolucion_de_venta')`;

/**
 * Lo que la empresa puede mandar al costo de ventas aunque no sea una venta: todo menos lo que siempre sigue su cuenta
 * (traslado, obra, otro módulo, retiro, donación, faltante sin soporte y merma normal).
 */
const PUEDE_IR_AL_COSTO = sql`s.clase not in ('salida_por_venta', 'devolucion_de_venta', 'salida_de_traslado',
      'salida_a_produccion')
    and coalesce(s.destino, '') not in ('obra_de_activo_fijo', 'otro_modulo')
    and coalesce(s.causa, '') not in ('retiro_del_dueno', 'donacion')
    and (s.clase <> 'ajuste' or (coalesce(s.con_soporte, false) and coalesce(s.causa, '') <> 'merma_normal'))`;

/**
 * El documento de un movimiento de valor no lleva bodega y lo ve cualquiera: solo cuenta si se ve el documento de la
 * entrada que corrige, que sí la lleva.
 */
export const SE_VE_SU_ENTRADA = sql`exists (select 1 from inventarios.movimientos e
    join inventarios.documentos de on de.id = e.documento_id
   where e.id = m.movimiento_de_origen_id)`;

/** Las partes por salida del movimiento de valor `m`; el destino se lee aunque la salida sea de otra bodega. */
const porSalida = sql`select
    sum(r.monto) filter (where s.clase not in ${DE_VENTA}) as sin_venta,
    sum(r.monto) filter (where ${PUEDE_IR_AL_COSTO}) as al_costo
  from inventarios.repartos_por_salida r
  cross join lateral inventarios.destinos_de_movimientos(array[r.movimiento_de_salida_id]) s
 where r.documento_id = m.documento_id and r.movimiento_de_entrada_id = m.movimiento_de_origen_id`;

/**
 * De los movimientos de valor de unos artículos (`hechos` es su filtro): lo que fue a ventas, con lo que no tiene salida
 * (que también va al costo de ventas), y lo de salidas sin venta que la empresa puede mandar allí.
 */
export const ajustesDeLoHecho = ({ desde, hasta }: PeriodoDeReporte, hechos: SQL) => sql`select
    coalesce(sum(m.monto_a_resultados - coalesce(p.sin_venta, 0)), 0)::text as vendido,
    coalesce(sum(p.al_costo), 0)::text as "sinVender"
  from inventarios.movimientos m
  join inventarios.documentos d on d.id = m.documento_id
  join inventarios.articulos a on a.id = m.articulo_id
  left join lateral (${porSalida}) p on true
 where ${hechos} and m.vigente and m.tipo = 'valor' and d.estado = 'vigente'
   and d.clase in ('costo_adicional', 'rebaja_de_costo', 'correccion_de_produccion') and ${SE_VE_SU_ENTRADA}
   and m.fecha between ${desde}::date and ${hasta}::date`;

/**
 * Lo mismo para los ingredientes de lo hecho al vender: las partes que tocaron sus salidas de venta, de las bodegas que
 * se ven (las del documento de la salida).
 */
export const ajustesAlVender = ({ desde, hasta }: PeriodoDeReporte, porLote: SQL) => sql`
  select coalesce(sum(r.monto), 0)::text as costo
    from inventarios.repartos_por_salida r
    join inventarios.documentos d on d.id = r.documento_id and d.estado = 'vigente'
    join inventarios.movimientos s on s.id = r.movimiento_de_salida_id and s.tipo = 'salida' and s.vigente
    join inventarios.documentos ds on ds.id = s.documento_id and ds.estado = 'vigente'
    join produccion.preparaciones p on p.linea_de_venta_id = s.linea_de_origen_id and p.vigente
   where d.fecha between ${desde}::date and ${hasta}::date and s.articulo_id not in (${porLote})`;
