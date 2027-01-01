-- ORD-C6: las cantidades de cada cosa pedida para Presupuestos y «Dinero por mes». Ve todas las localidades y bodegas
-- de la empresa activa (el presupuesto es de toda la empresa) y entrega solo lo necesario: ni número, ni producto, ni
-- personas. Lo que se hace con las cantidades lo decide el dominio (`pedido-pendiente.ts`).
CREATE FUNCTION "compras"."pedido_para_presupuesto"()
RETURNS TABLE (
  linea_id uuid, proveedor_id uuid, concepto_id uuid, destino text, entra_a_bodega boolean, fecha date,
  enviada_en text, pedida numeric, cerrada numeric, por_recibos numeric, directa numeric, facturada numeric,
  devuelta_con_reposicion numeric, devuelta_sin_reposicion numeric, ligada_en_bodega numeric, sin_precio_recibida numeric,
  total numeric, costo numeric, tipo_oficial numeric, sin_precio boolean, sin_ligar boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH suyas AS (
    SELECT o.id, o.empresa_id, o.proveedor_id, o.fecha, o.fecha_esperada, o.enviada_en, o.tipo_de_cambio_oficial
    FROM compras.ordenes o
    WHERE o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
      AND o.estado IN ('vigente', 'cerrada')
  ), ids AS (
    SELECT coalesce(array_agg(id), '{}') AS ordenes FROM suyas
  ), recibos AS (
    SELECT lr.linea_de_orden_id AS linea, sum(lr.cantidad) AS cantidad,
      sum(lr.cantidad) FILTER (WHERE EXISTS (
        SELECT 1 FROM inventarios.renglones_sin_precio p
        WHERE p.documento_id = r.documento_de_inventario_id AND p.linea_de_origen_id = lr.linea_de_orden_id
      ) AND NOT EXISTS (
        SELECT 1 FROM inventarios.movimientos m
        WHERE m.documento_id = r.documento_de_inventario_id AND m.linea_de_origen_id = lr.linea_de_orden_id AND m.vigente
      )) AS sin_precio
    FROM compras.recepciones r
    JOIN compras.lineas_de_recepciones lr ON lr.recepcion_id = r.id
    JOIN suyas o ON o.id = r.orden_id
    WHERE r.estado = 'vigente'
    GROUP BY lr.linea_de_orden_id
  ), entradas AS (
    -- En unidad base: lo que entró por los recibos de cada línea, menos lo devuelto, y cuánto de eso ya está ligado.
    SELECT m.linea_de_origen_id AS linea,
      sum(m.cantidad + coalesce((
        SELECT sum(s.cantidad) FROM inventarios.movimientos s
        JOIN inventarios.documentos x ON x.id = s.documento_id AND x.estado = 'vigente'
          AND x.clase = 'devolucion_por_facturar'
        WHERE s.movimiento_de_origen_id = m.id AND s.vigente), 0)) AS cantidad,
      sum(coalesce((
        SELECT sum(g.cantidad) FROM inventarios.renglones_de_facturas_de_entradas g
        WHERE g.movimiento_id = m.id AND g.vigente), 0)) AS ligada
    FROM inventarios.movimientos m
    JOIN inventarios.documentos d ON d.id = m.documento_id AND d.empresa_id = m.empresa_id
    WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
      AND d.clase = 'entrada_por_facturar' AND d.estado = 'vigente' AND d.modulo_de_origen = 'compras'
      AND m.vigente AND m.tipo = 'entrada' AND m.linea_de_origen_id IS NOT NULL
    GROUP BY m.linea_de_origen_id
  ), facturado AS (
    SELECT f.linea_de_orden_id AS linea,
      sum(f.cantidad) FILTER (WHERE f.signo = 1) AS facturada,
      sum(f.cantidad) FILTER (WHERE f.signo = -1 AND f.repone) AS con_reposicion,
      sum(f.cantidad) FILTER (WHERE f.signo = -1 AND NOT f.repone) AS sin_reposicion
    FROM compras.facturas_de_ordenes f
    JOIN suyas o ON o.id = f.orden_id
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.vigente
    GROUP BY f.linea_de_orden_id
  )
  SELECT l.id, o.proveedor_id, l.concepto_id, l.destino_del_costo,
    l.destino_del_costo = 'inventario' AND l.articulo_id IS NOT NULL,
    coalesce(o.fecha_esperada, o.fecha),
    to_char(o.enviada_en at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    l.cantidad, l.cantidad_cerrada,
    coalesce(r.cantidad, 0) - coalesce(v.cantidad, 0), coalesce(x.cantidad, 0),
    coalesce(g.facturada, 0), coalesce(g.con_reposicion, 0), coalesce(g.sin_reposicion, 0),
    coalesce(round((r.cantidad - coalesce(v.cantidad, 0)) * e.ligada / nullif(e.cantidad, 0), 4), 0),
    coalesce(r.sin_precio, 0), l.total, l.costo, o.tipo_de_cambio_oficial,
    l.precio_unitario IS NULL AND l.monto_estimado IS NULL,
    EXISTS (
      SELECT 1 FROM libro_de_compras.documentos d
      JOIN libro_de_compras.lineas_de_documento ld ON ld.documento_id = d.id AND ld.empresa_id = d.empresa_id
      WHERE d.empresa_id = o.empresa_id AND d.proveedor_id = o.proveedor_id AND d.estado = 'vigente'
        AND d.tipo NOT IN ('nota_de_credito', 'nota_de_debito') AND d.fecha_emision >= o.fecha
        AND ld.concepto_id = l.concepto_id
        AND NOT EXISTS (SELECT 1 FROM compras.facturas_de_ordenes f
          WHERE f.linea_de_documento_id = ld.id AND f.vigente)
        AND NOT EXISTS (SELECT 1 FROM inventarios.renglones_de_facturas_de_entradas g
          WHERE g.linea_de_documento_id = ld.id AND g.vigente)
    )
  FROM suyas o
  JOIN compras.lineas_de_ordenes l ON l.orden_id = o.id
  LEFT JOIN recibos r ON r.linea = l.id
  LEFT JOIN compras.devuelto_de_las_ordenes((SELECT ordenes FROM ids)) v ON v.linea_id = l.id
  LEFT JOIN compras.recibido_directo_de_las_ordenes((SELECT ordenes FROM ids)) x ON x.linea_id = l.id
  LEFT JOIN entradas e ON e.linea = l.id
  LEFT JOIN facturado g ON g.linea = l.id
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."pedido_para_presupuesto"() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."pedido_para_presupuesto"() TO arrancar_app;
