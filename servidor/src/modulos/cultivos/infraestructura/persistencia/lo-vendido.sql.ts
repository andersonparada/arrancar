import { sql, type SQL } from 'drizzle-orm';

/**
 * Si el usuario ve la venta de la salida `s` (Ventas y cobros aplica su alcance por caja). Se une por el documento de la
 * línea: lo descargado después no lleva el de la venta.
 */
export const SE_VE_LA_VENTA = sql`exists (select 1 from cuentas_por_cobrar.lineas_de_venta l
  join cuentas_por_cobrar.ventas v on v.id = l.venta_id
  where l.documento_de_inventario_id = s.documento_id and v.estado = 'vigente')`;

interface Reparto {
  monto: SQL;
  lote: SQL;
  /** Qué devoluciones `r` son anteriores al hecho que se reparte. */
  antes: SQL;
}

/**
 * De lo que le tocó a la salida `s` (documento `d`), lo que es costo de una venta del mismo lote: sin lo que ya se había
 * devuelto. Las demás salidas, cero.
 */
export const loVendido = ({ monto, lote, antes }: Reparto) => sql`case
  when d.clase = 'salida_por_venta' and s.lote_id = ${lote}
  then ${monto} * (1 - coalesce((select sum(r.cantidad) from inventarios.movimientos r
         join inventarios.documentos dr on dr.id = r.documento_id and dr.clase = 'devolucion_de_venta'
        where r.vigente and r.movimiento_de_origen_id = s.id and ${antes}), 0) / -s.cantidad)
  else 0 end`;
