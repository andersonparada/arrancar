-- VCJ-9: el aviso «Este cliente tiene N ventas sin factura» contaba las de mostrador sin cliente. La búsqueda dice ahora
-- cuáles son del cliente pedido y las pone primero, para que el tope de la lista no las deje fuera. Cambia lo que
-- devuelve la función: hay que soltarla, crearla de nuevo y volver a dar sus privilegios.
DROP FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer);
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.ventas_por_ligar(p_cliente uuid, p_total numeric, p_fecha date, p_dias integer)
RETURNS TABLE (venta_id uuid, numero text, fecha date, total_centavos bigint, fiada boolean, motivo text, del_cliente boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  anotadas AS (
    SELECT v.*, coalesce((SELECT sum(d.total) FROM cuentas_por_cobrar.devoluciones_de_venta d
             WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente'), 0) AS devuelto
      FROM cuentas_por_cobrar.ventas v
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.clase = 'control' AND v.estado = 'vigente' AND v.fecha_de_entrega IS NOT NULL
       AND v.fecha_de_entrega <= p_fecha + 31
       AND (v.cliente_id = p_cliente
         OR (v.cliente_id IS NULL AND (p_dias IS NULL OR v.fecha_de_entrega >= p_fecha - p_dias)))
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
             WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente)
  )
  SELECT v.id, coalesce(v.numero_impreso, v.numero::text), v.fecha_de_entrega,
         ((v.total - v.devuelto) * 100)::bigint,
         EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c WHERE c.empresa_id = v.empresa_id
             AND c.venta_id = v.id AND c.origen = 'venta_de_control' AND c.estado = 'vigente'),
         CASE
           WHEN v.devuelto > 0 THEN 'con_devolucion'
           WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c
               JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = c.id AND k.estado = 'vigente'
              WHERE c.empresa_id = v.empresa_id AND c.venta_id = v.id) THEN 'con_castigo'
           WHEN NOT v.inscrita_al_vender THEN 'antes_de_la_inscripcion'
           WHEN v.fecha_de_entrega > p_fecha THEN 'entrega_posterior'
         END,
         coalesce(v.cliente_id = p_cliente, false)
    FROM anotadas v
   WHERE v.total > v.devuelto AND (p_total IS NULL OR v.total = p_total OR v.total - v.devuelto = p_total)
   ORDER BY (v.cliente_id IS NULL), v.fecha_de_entrega DESC, v.numero DESC
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer) TO arrancar_app;
