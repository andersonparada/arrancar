-- VYC-F2: la caja exige Bancos (decisión del 2026-12-02). Bancos no se desactiva mientras alguna empresa de la cuenta
-- tenga la caja encendida. La seguridad por filas deja a la app ver solo su empresa; la desactivación la hace Soporte
-- sobre la cuenta, así que el conteo pasa por una función `security definer` de solo lectura, que devuelve un número
-- (nunca filas) y solo responde por la cuenta de la transacción en curso (`app.cuenta_id`, que fija la transacción de
-- módulos de la cuenta): preguntar por otra cuenta devuelve cero, así que no sirve para espiar cuentas ajenas.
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
    WHERE e.cuenta_id = cuenta
      AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
      AND f.caja;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_con_caja_encendida(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_con_caja_encendida(uuid) TO arrancar_app;
