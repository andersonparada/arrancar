-- ORD-C6: lo recibido sin factura para Presupuestos y «Dinero por mes». Ve todas las bodegas de la empresa activa (el
-- presupuesto es de toda la empresa) y devuelve solo montos, fechas, proveedor y concepto.
CREATE FUNCTION inventarios.entregas_para_presupuesto()
RETURNS TABLE (
  movimiento_id uuid, linea_de_origen_id uuid, fecha date, registrado_en text, proveedor_id uuid, concepto_id uuid,
  costo numeric, devuelto numeric, ligado numeric, de_baja numeric, de_baja_sin_comprar numeric, iva numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT m.id, CASE WHEN d.modulo_de_origen = 'compras' THEN m.linea_de_origen_id END, d.fecha,
    to_char(d.creado_en at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), d.proveedor_id, a.concepto_de_gasto_id,
    m.costo_total,
    (SELECT coalesce(sum(s.monto_de_nota), 0) FROM inventarios.movimientos s
      JOIN inventarios.documentos o ON o.id = s.documento_id AND o.estado = 'vigente'
        AND o.clase = 'devolucion_por_facturar'
      WHERE s.movimiento_de_origen_id = m.id AND s.vigente),
    (SELECT coalesce(sum(r.costo_recibido), 0) FROM inventarios.renglones_de_facturas_de_entradas r
      WHERE r.movimiento_id = m.id AND r.vigente),
    (SELECT coalesce(sum(c.monto), 0) FROM inventarios.cierres_de_entradas_por_facturar c
      WHERE c.movimiento_id = m.id AND c.vigente),
    (SELECT coalesce(sum(c.monto), 0) FROM inventarios.cierres_de_entradas_por_facturar c
      WHERE c.movimiento_id = m.id AND c.vigente AND c.clase_de_baja <> 'deuda_perdonada'),
    coalesce(e.iva_estimado, 0)
  FROM inventarios.documentos d
  JOIN inventarios.movimientos m ON m.documento_id = d.id AND m.empresa_id = d.empresa_id
    AND m.vigente AND m.tipo = 'entrada'
  JOIN inventarios.articulos a ON a.id = m.articulo_id
  LEFT JOIN inventarios.entradas_por_facturar e ON e.movimiento_id = m.id
  WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    AND d.clase = 'entrada_por_facturar' AND d.estado = 'vigente'
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.entregas_para_presupuesto() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.entregas_para_presupuesto() TO arrancar_app;--> statement-breakpoint

CREATE FUNCTION inventarios.ligas_para_presupuesto()
RETURNS TABLE (
  concepto_id uuid, fecha_de_entrada date, fecha_de_documento date, fecha_de_liga date,
  recibido numeric, facturado numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT l.concepto_id, e.fecha, c.fecha_emision, f.fecha, r.costo_recibido, r.costo_facturado
  FROM inventarios.renglones_de_facturas_de_entradas r
  JOIN inventarios.facturas_de_entradas f ON f.id = r.factura_de_entrada_id AND f.estado = 'vigente'
  JOIN inventarios.movimientos m ON m.id = r.movimiento_id
  JOIN inventarios.documentos e ON e.id = m.documento_id AND e.estado = 'vigente'
  JOIN libro_de_compras.documentos c ON c.id = r.documento_de_compra_id AND c.estado = 'vigente'
  JOIN libro_de_compras.lineas_de_documento l ON l.id = r.linea_de_documento_id
  WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND r.vigente
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.ligas_para_presupuesto() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.ligas_para_presupuesto() TO arrancar_app;--> statement-breakpoint

-- Lo que no se puede sumar o podría sumarse dos veces: entregas sin precio y proveedores con entregas pendientes que ya
-- tienen en el Libro una compra para bodega sin ligar ni recibir.
CREATE FUNCTION inventarios.avisos_de_entregas_para_presupuesto()
RETURNS TABLE (sin_precio integer, posible_repetido boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH entradas AS (
    SELECT d.id, d.empresa_id, d.proveedor_id, d.fecha FROM inventarios.documentos d
    WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
      AND d.clase = 'entrada_por_facturar' AND d.estado = 'vigente'
  ), pendientes AS (
    SELECT DISTINCT e.empresa_id, e.proveedor_id, e.fecha FROM entradas e
    JOIN inventarios.movimientos m ON m.documento_id = e.id AND m.vigente AND m.tipo = 'entrada'
    WHERE m.cantidad
      + coalesce((SELECT sum(s.cantidad) FROM inventarios.movimientos s
          JOIN inventarios.documentos o ON o.id = s.documento_id AND o.estado = 'vigente'
            AND o.clase = 'devolucion_por_facturar'
          WHERE s.movimiento_de_origen_id = m.id AND s.vigente), 0)
      - coalesce((SELECT sum(r.cantidad) FROM inventarios.renglones_de_facturas_de_entradas r
          WHERE r.movimiento_id = m.id AND r.vigente), 0)
      - coalesce((SELECT sum(c.cantidad) FROM inventarios.cierres_de_entradas_por_facturar c
          WHERE c.movimiento_id = m.id AND c.vigente), 0) > 0
  )
  SELECT
    (SELECT count(*)::integer FROM entradas e
      WHERE NOT EXISTS (SELECT 1 FROM inventarios.movimientos m WHERE m.documento_id = e.id AND m.vigente)),
    EXISTS (
      SELECT 1 FROM pendientes p
      JOIN libro_de_compras.documentos c ON c.empresa_id = p.empresa_id AND c.proveedor_id = p.proveedor_id
        AND c.estado = 'vigente' AND c.tipo NOT IN ('nota_de_credito', 'nota_de_debito')
        AND c.fecha_emision >= p.fecha - 31
      JOIN libro_de_compras.lineas_de_documento l ON l.documento_id = c.id AND l.en_puente_de_inventario
      WHERE NOT EXISTS (SELECT 1 FROM inventarios.renglones_de_facturas_de_entradas r
          WHERE r.linea_de_documento_id = l.id AND r.vigente)
        AND NOT EXISTS (SELECT 1 FROM inventarios.movimientos m
          WHERE m.linea_de_documento_de_compra_id = l.id AND m.vigente)
    )
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.avisos_de_entregas_para_presupuesto() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.avisos_de_entregas_para_presupuesto() TO arrancar_app;
