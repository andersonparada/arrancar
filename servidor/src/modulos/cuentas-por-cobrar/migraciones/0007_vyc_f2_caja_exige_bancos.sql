-- VYC-F2: la caja exige Bancos (decisión del 2026-12-02). Bancos no se desactiva mientras alguna empresa de la cuenta
-- tenga la caja encendida. La seguridad por filas deja a la app ver solo su empresa; la desactivación la hace Soporte
-- sobre la cuenta, así que el conteo pasa por una función `security definer` de solo lectura, que devuelve un número
-- (nunca filas) y solo mira las empresas de la cuenta que se le pregunta.
CREATE FUNCTION cuentas_por_cobrar.empresas_con_caja_encendida(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::integer
    FROM cuentas_por_cobrar.funciones_de_empresa f
    JOIN core.empresas e ON e.id = f.empresa_id
    WHERE e.cuenta_id = cuenta AND f.caja;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_caja_encendida(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_caja_encendida(uuid) TO arrancar_app;
