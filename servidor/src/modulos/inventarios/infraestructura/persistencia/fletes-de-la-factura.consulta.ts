import { sql, type SQL } from 'drizzle-orm';

export type FilaDeFlete = {
  linea_id: string;
  movimiento_id: string;
  articulo_id: string;
  fecha: string;
  repartido: string;
  rebajado: string;
};

/** Lo que las notas vigentes ya le rebajaron a esa línea de flete en esa entrada, en positivo. */
const rebajado = sql`(select coalesce(-sum(r2.monto), 0) from inventarios.repartos_de_costo r2
  join inventarios.movimientos m2 on m2.documento_id = r2.documento_id
    and m2.movimiento_de_origen_id = r2.movimiento_de_entrada_id and m2.vigente and m2.tipo = 'valor'
  where r2.linea_rebajada_id = l.id and r2.movimiento_de_entrada_id = e.id)`;

/** Por línea de la factura y entrada: lo repartido como costo adicional vigente y lo ya rebajado. */
export const fletesDeLaFacturaSql = (documentoDeCompraId: string): SQL => sql`
  select l.id as linea_id, e.id as movimiento_id, e.articulo_id, e.fecha::text as fecha,
    sum(r.monto) as repartido, ${rebajado} as rebajado
  from libro_de_compras.lineas_de_documento l
  join inventarios.movimientos m on m.linea_de_documento_de_compra_id = l.id and m.vigente and m.tipo = 'valor'
  join inventarios.repartos_de_costo r on r.documento_id = m.documento_id
    and r.movimiento_de_entrada_id = m.movimiento_de_origen_id
  join inventarios.movimientos e on e.id = m.movimiento_de_origen_id
  where l.documento_id = ${documentoDeCompraId}
    -- El ajuste de una liga sube o baja el costo de la mercadería: no es un flete que una nota pueda rebajar.
    and not exists (select 1 from inventarios.renglones_de_facturas_de_entradas g where g.documento_de_ajuste_id = m.documento_id)
  group by l.id, l.numero, e.id, e.articulo_id, e.fecha, e.secuencia
  order by l.numero, e.fecha, e.secuencia`;
