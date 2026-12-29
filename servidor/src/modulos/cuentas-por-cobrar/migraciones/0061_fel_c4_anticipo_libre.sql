-- Factura electrónica C4: el anticipo de un pedido ya certificado deja de estar reservado.
--
-- El cargo de la factura certificada nace del Libro, sin `venta_id`; solo `ventas.cargo_id` los une, y `ventas` se ve
-- por caja. Quien usa el saldo a favor puede no tener la caja del pedido, así que la pregunta corre como el dueño
-- (`security definer`, sin RLS), con `search_path` vacío; la empresa sale de `app.empresa_id` y solo responde sí o no.
CREATE FUNCTION cuentas_por_cobrar.venta_con_cargo(venta uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1 FROM cuentas_por_cobrar.ventas v
     WHERE v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND v.id = venta
       AND v.cargo_id IS NOT NULL
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.venta_con_cargo(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.venta_con_cargo(uuid) TO arrancar_app;
