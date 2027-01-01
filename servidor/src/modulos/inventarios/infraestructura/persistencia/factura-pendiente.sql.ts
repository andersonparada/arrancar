import { sql } from 'drizzle-orm';

/**
 * Los fragmentos que comparten el cierre, el filtro de la lista, el reporte y el costo del faltante. Suponen los alias
 * `l` (`lineas_de_ajuste`) y `a` (`ajustes`). Una prueba los compara con `estadoDeLaFactura` del dominio.
 */
export const CANTIDAD_DEVUELTA = sql`coalesce((select sum(c.cantidad) from inventarios.movimientos c
  where c.movimiento_de_origen_id = l.movimiento_id and c.tipo = 'entrada' and c.vigente), 0)`;

export const CORREGIDO_POR_COMPLETO = sql`(${CANTIDAD_DEVUELTA} >= -l.cantidad)`;

/** El costo del faltante menos lo que los errores de registro vigentes devolvieron. */
export const COSTO_QUE_FALTA = sql`((select -f.costo_total from inventarios.movimientos f where f.id = l.movimiento_id)
  - coalesce((select sum(c.costo_total) from inventarios.movimientos c
      where c.movimiento_de_origen_id = l.movimiento_id and c.tipo = 'entrada' and c.vigente), 0))`;

/** Un reparto está vigente si lo está su movimiento de valor: los anulados se conservan como historia. */
export const REPARTOS_VIGENTES = sql`coalesce((select sum(r.monto) from inventarios.repartos_por_salida r
  where r.movimiento_de_salida_id = l.movimiento_id
    and exists (select 1 from inventarios.movimientos v
                 where v.documento_id = r.documento_id and v.movimiento_de_origen_id = r.movimiento_de_entrada_id
                   and v.tipo = 'valor' and v.vigente)), 0)`;

/**
 * Los repartos en la proporción de lo que sigue faltando, como `costoPorFacturarDe`: el de la salida no baja cuando se
 * corrige parte del faltante.
 */
const REPARTOS_POR_FACTURAR = sql`round(${REPARTOS_VIGENTES} * greatest(-l.cantidad - ${CANTIDAD_DEVUELTA}, 0)
  / nullif(-l.cantidad, 0), 2)`;

/** Lo que sigue faltando con sus repartos, igual que `costoPorFacturarDe`: lo usan el filtro, el cierre y el reporte. */
export const COSTO_POR_FACTURAR = sql`(${COSTO_QUE_FALTA} + ${REPARTOS_POR_FACTURAR})`;

/** «Pendiente»: sin respuesta, o «No se factura» por no tener costo a la que después le llegó uno. */
export const FACTURA_PENDIENTE = sql`(l.requiere_factura and a.estado = 'aprobado'
  and (l.factura_resolucion is null or l.sin_factura_por = 'sin_costo')
  and not coalesce(${CORREGIDO_POR_COMPLETO}, false)
  and (l.factura_resolucion is null or ${COSTO_POR_FACTURAR} <> 0))`;

/** Merma normal de un perecedero, aprobada y sin acta: su IVA lo confirma el contador (INV-MERMA §7). */
export const MERMA_POR_CONFIRMAR = sql`(l.iva_por_confirmar and l.con_soporte is not true and a.estado = 'aprobado'
  and not coalesce(${CORREGIDO_POR_COMPLETO}, false))`;
