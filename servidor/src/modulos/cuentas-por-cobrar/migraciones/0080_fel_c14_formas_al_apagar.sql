-- FEL-C14: Factura electrónica no se apaga con formas de venta que certifican. Solo cuenta, y solo de la cuenta de la
-- transacción.
CREATE FUNCTION cuentas_por_cobrar.empresas_con_formas_certificadoras(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT f.empresa_id)::integer
    FROM cuentas_por_cobrar.formas_de_venta f
    JOIN core.empresas e ON e.id = f.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND f.modo_fel = 'certificador'
     AND f.activa
     -- Con Ventas apagado no se vende por ninguna forma ni se nombra.
     AND EXISTS (SELECT 1 FROM core.cuenta_modulos m
                  WHERE m.cuenta_id = e.cuenta_id AND m.modulo_clave = 'cuentas-por-cobrar')
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_formas_certificadoras(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_formas_certificadoras(uuid) TO arrancar_app;
