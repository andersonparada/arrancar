-- FEL-C14: la venta que rechazó el certificador y el pedido con certificador sin entregar solo se resuelven con Factura
-- electrónica, Ventas y el Libro encendidos; todavía (o ya) no tienen una solicitud que los cuente. Solo cuenta, y solo
-- de la cuenta de la transacción.
CREATE FUNCTION cuentas_por_cobrar.empresas_con_ventas_sin_factura(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT v.empresa_id)::integer
    FROM cuentas_por_cobrar.ventas v
    JOIN core.empresas e ON e.id = v.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND (v.estado_fiscal = 'rechazado' OR (v.estado_fiscal = 'por_certificar' AND v.fecha_de_entrega IS NULL))
     -- Con Ventas apagado no se nombra.
     AND EXISTS (SELECT 1 FROM core.cuenta_modulos m
                  WHERE m.cuenta_id = e.cuenta_id AND m.modulo_clave = 'cuentas-por-cobrar')
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_ventas_sin_factura(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_ventas_sin_factura(uuid) TO arrancar_app;
--> statement-breakpoint
-- Antes de volver al portal: los pedidos de esa conexión que todavía no tienen factura pedida y ya no se podrían
-- entregar. Cuenta todos, aunque quien pregunta no tenga todas las cajas; solo de la empresa de la transacción.
CREATE FUNCTION cuentas_por_cobrar.pedidos_sin_entregar_de_la_conexion(conexion uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::integer
    FROM cuentas_por_cobrar.ventas v
    JOIN cuentas_por_cobrar.formas_de_venta f ON f.id = v.forma_id AND f.empresa_id = v.empresa_id
   WHERE v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND f.conexion_fel_id = conexion
     AND v.estado = 'vigente'
     AND v.estado_fiscal = 'por_certificar'
     AND v.fecha_de_entrega IS NULL
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.pedidos_sin_entregar_de_la_conexion(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.pedidos_sin_entregar_de_la_conexion(uuid) TO arrancar_app;
