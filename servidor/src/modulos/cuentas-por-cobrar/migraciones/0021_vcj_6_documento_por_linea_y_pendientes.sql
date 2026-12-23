-- VCJ-6: las líneas que ya salieron guardan el documento con el que salieron (hasta aquí solo lo tenía la venta).
UPDATE cuentas_por_cobrar.lineas_de_venta l
   SET documento_de_inventario_id = v.documento_de_inventario_id
  FROM cuentas_por_cobrar.ventas v
 WHERE v.id = l.venta_id AND v.empresa_id = l.empresa_id
   AND l.estado_de_descarga IN ('hecha', 'revertida') AND l.documento_de_inventario_id IS NULL;
--> statement-breakpoint
-- VCJ-6: tres preguntas sobre las ventas de todas las cajas, sin el alcance de cajas.
--
-- `ventas` y `lineas_de_venta` solo se ven en las cajas asignadas a cada usuario. Quien cierra el mes del inventario o
-- administra los menús puede no tener todas las cajas, y con la política por alcance vería como libre lo que no lo está.
-- Por eso corren como el dueño (`security definer`, sin RLS), con `search_path` vacío; la empresa sale de
-- `app.empresa_id` (la fija la unidad de trabajo), nunca de un parámetro, y solo devuelven un número o un sí o no.
CREATE FUNCTION cuentas_por_cobrar.descargas_pendientes_hasta(hasta date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::int
    FROM cuentas_por_cobrar.lineas_de_venta l
    JOIN cuentas_por_cobrar.ventas v ON v.id = l.venta_id AND v.empresa_id = l.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.estado_de_descarga = 'pendiente'
     AND v.estado = 'vigente'
     AND v.fecha_de_entrega <= hasta
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.descargas_pendientes_hasta(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.descargas_pendientes_hasta(date) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.menu_con_ventas(menu uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1 FROM cuentas_por_cobrar.lineas_de_venta l
     WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND l.menu_id = menu
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.menu_con_ventas(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.menu_con_ventas(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.vendido_del_menu(menu uuid)
RETURNS TABLE (producto_id uuid, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT l.producto_id, sum(l.cantidad)
    FROM cuentas_por_cobrar.lineas_de_venta l
    JOIN cuentas_por_cobrar.ventas v ON v.id = l.venta_id AND v.empresa_id = l.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.menu_id = menu
     AND v.estado = 'vigente'
   GROUP BY l.producto_id
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.vendido_del_menu(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.vendido_del_menu(uuid) TO arrancar_app;
--> statement-breakpoint
-- Lo que impide desactivar los módulos: cuántas empresas de la cuenta de la transacción (también las inactivas) tienen algo
-- por salir. Devuelven solo un número.
CREATE FUNCTION cuentas_por_cobrar.empresas_con_ventas_por_descargar(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT v.empresa_id)::int
    FROM core.empresas e
    JOIN cuentas_por_cobrar.ventas v ON v.empresa_id = e.id
    JOIN cuentas_por_cobrar.lineas_de_venta l ON l.venta_id = v.id AND l.empresa_id = v.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND (l.estado_de_descarga = 'pendiente')
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_ventas_por_descargar(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_ventas_por_descargar(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.empresas_con_mercaderia_sin_salir(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT v.empresa_id)::int
    FROM core.empresas e
    JOIN cuentas_por_cobrar.ventas v ON v.empresa_id = e.id
    JOIN cuentas_por_cobrar.lineas_de_venta l ON l.venta_id = v.id AND l.empresa_id = v.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND (l.estado_de_descarga = 'pendiente' OR (v.entrega = 'pendiente' AND l.descarga = 'existencia'))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_mercaderia_sin_salir(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_mercaderia_sin_salir(uuid) TO arrancar_app;
