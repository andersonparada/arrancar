-- ORD-C4: lo recibido directo en «Por recibir» de las líneas del Libro que se van a ligar a una orden, que la orden
-- todavía no cuenta como recibido, para sugerir cuánto cobra la factura. Solo cantidades, en la unidad pedida; nula si
-- no se puede saber (otra unidad, o la línea ya está ligada a otra cosa).
CREATE FUNCTION "compras"."recibido_directo_por_ligar"(la_orden uuid, las_lineas uuid[])
RETURNS TABLE (linea_de_documento uuid, linea_de_orden uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH ligadas AS (
    SELECT f.linea_de_documento_id AS linea, array_agg(DISTINCT f.linea_de_orden_id) AS destinos
    FROM compras.facturas_de_ordenes f
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.vigente AND f.signo = 1 AND f.linea_de_documento_id = ANY (las_lineas)
      AND f.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    GROUP BY f.linea_de_documento_id
  ), directas AS (
    SELECT m.linea_de_documento_de_compra_id AS linea_de_documento, l.id AS linea_de_orden, g.destinos,
      CASE WHEN m.unidad_escrita_id = l.unidad_id THEN m.cantidad_escrita
        WHEN l.unidad_id IS NULL OR l.unidad_id = a.unidad_base_id THEN m.cantidad END AS cantidad
    FROM compras.lineas_de_ordenes l
    JOIN inventarios.articulos a ON a.id = l.articulo_id
    JOIN inventarios.movimientos m ON m.articulo_id = a.id AND m.empresa_id = l.empresa_id AND m.vigente
      AND m.tipo = 'entrada' AND m.linea_de_documento_de_compra_id = ANY (las_lineas)
    JOIN inventarios.documentos i ON i.id = m.documento_id AND i.estado = 'vigente' AND i.clase = 'recepcion_de_compra'
    LEFT JOIN ligadas g ON g.linea = m.linea_de_documento_de_compra_id
    WHERE l.orden_id = la_orden AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
  SELECT linea_de_documento, linea_de_orden,
    CASE WHEN bool_or(destinos IS NOT NULL OR cantidad IS NULL) THEN NULL ELSE sum(cantidad) END
  FROM directas
  -- Ligada solo a esta línea de la orden, la orden ya la cuenta como recibida.
  WHERE destinos IS DISTINCT FROM ARRAY[linea_de_orden]
  GROUP BY linea_de_documento, linea_de_orden
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."recibido_directo_por_ligar"(uuid, uuid[]) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."recibido_directo_por_ligar"(uuid, uuid[]) TO arrancar_app;
