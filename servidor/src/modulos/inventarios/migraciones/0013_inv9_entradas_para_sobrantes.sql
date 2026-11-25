-- El costo de un sobrante sale de la ultima entrada con costo real del articulo en TODA la empresa (V-5), no solo
-- de las bodegas que ve quien aprueba el ajuste: el costo no puede depender de quien lo aprueba. Para saber de que clase
-- es cada entrada hay que unir con `documentos`, que tiene alcance por bodega. Esta funcion da solo lo que el calculo
-- necesita (fecha, orden, cantidad, costo, clase, causa y lo repartido por costos adicionales y rebajas) de las
-- entradas vigentes de UN articulo de la empresa activa (app.empresa_id, nunca un parametro): ni bodega, ni lote, ni
-- documento. Corre con los permisos del dueño de las tablas (la RLS de alcance no lo alcanza).
CREATE FUNCTION inventarios.entradas_del_articulo(p_articulo uuid)
RETURNS TABLE (
  fecha date,
  secuencia bigint,
  cantidad numeric,
  costo_total numeric,
  clase text,
  causa text,
  tiene_origen boolean,
  repartos numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, inventarios
AS $$
  SELECT m.fecha, m.secuencia, m.cantidad, m.costo_total, d.clase, d.causa,
         (m.movimiento_de_origen_id IS NOT NULL),
         coalesce((
           SELECT sum(r.monto)
             FROM inventarios.repartos_de_costo r
             JOIN inventarios.documentos dr ON dr.id = r.documento_id AND dr.estado = 'vigente'
            WHERE r.movimiento_de_entrada_id = m.id
         ), 0)
    FROM inventarios.movimientos m
    JOIN inventarios.documentos d ON d.id = m.documento_id
   WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND m.articulo_id = p_articulo
     AND m.tipo = 'entrada'
     AND m.vigente;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION inventarios.entradas_del_articulo(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.entradas_del_articulo(uuid) TO arrancar_app;
