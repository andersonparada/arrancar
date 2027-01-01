-- Lo que Contabilidad cuadra y revisa de «Me llegó»: cada entrada vigente de la empresa activa a una fecha, con lo que
-- todavía se le debe al proveedor. Ve todas las bodegas (los documentos se leen por bodega y el saldo saldría recortado)
-- y devuelve solo lo necesario.
CREATE FUNCTION inventarios.por_facturar_al(p_fecha date)
RETURNS TABLE (numero integer, proveedor_id uuid, fecha date, monto numeric, pendiente boolean, sin_precio boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH entradas AS (
    SELECT d.id, d.empresa_id, d.numero, d.proveedor_id, d.fecha FROM inventarios.documentos d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.clase = 'entrada_por_facturar' AND d.estado = 'vigente' AND d.fecha <= p_fecha
  ), renglones AS (
    SELECT e.id AS entrada_id, m.cantidad, m.costo_total, devuelto.cantidad AS devuelta, devuelto.monto AS monto_devuelto,
           ligado.cantidad AS ligada, ligado.monto AS monto_ligado, baja.cantidad AS de_baja, baja.monto AS monto_de_baja
      FROM entradas e
      JOIN inventarios.movimientos m ON m.documento_id = e.id AND m.empresa_id = e.empresa_id
       AND m.vigente AND m.tipo = 'entrada'
     CROSS JOIN LATERAL (
       SELECT coalesce(sum(-s.cantidad), 0) AS cantidad, coalesce(sum(s.monto_de_nota), 0) AS monto
         FROM inventarios.movimientos s
         JOIN inventarios.documentos o ON o.id = s.documento_id AND o.empresa_id = e.empresa_id
        WHERE s.movimiento_de_origen_id = m.id AND s.empresa_id = e.empresa_id AND s.vigente
          AND o.estado = 'vigente' AND o.clase = 'devolucion_por_facturar' AND s.fecha <= p_fecha) devuelto
     CROSS JOIN LATERAL (
       SELECT coalesce(sum(r.cantidad), 0) AS cantidad, coalesce(sum(r.costo_recibido), 0) AS monto
         FROM inventarios.renglones_de_facturas_de_entradas r
         JOIN inventarios.facturas_de_entradas f ON f.id = r.factura_de_entrada_id AND f.empresa_id = e.empresa_id
        WHERE r.movimiento_id = m.id AND r.empresa_id = e.empresa_id AND r.vigente AND f.fecha <= p_fecha) ligado
     CROSS JOIN LATERAL (
       SELECT coalesce(sum(c.cantidad), 0) AS cantidad, coalesce(sum(c.monto), 0) AS monto
         FROM inventarios.cierres_de_entradas_por_facturar c
        WHERE c.movimiento_id = m.id AND c.empresa_id = e.empresa_id AND c.vigente AND c.fecha <= p_fecha) baja
  )
  SELECT e.numero, e.proveedor_id, e.fecha,
         coalesce(sum(r.costo_total - r.monto_devuelto - r.monto_ligado - r.monto_de_baja), 0),
         coalesce(bool_or(r.cantidad > r.devuelta + r.ligada + r.de_baja), false),
         count(r.entrada_id) = 0
    FROM entradas e
    LEFT JOIN renglones r ON r.entrada_id = e.id
   GROUP BY e.id, e.numero, e.proveedor_id, e.fecha
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.por_facturar_al(date) FROM public;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.por_facturar_al(date) TO arrancar_app;
