-- CXC-6: el aviso del cierre de la carga inicial cuenta los turnos abiertos antes de la fecha de inicio de **todas** las
-- cajas (EM-2 §2.1), también de las que quien cierra no ve (RLS por caja). Función `security definer` de solo lectura,
-- acotada a `app.empresa_id`, con `search_path` vacío y solo para `arrancar_app`: devuelve un número, nunca filas.
CREATE FUNCTION cuentas_por_cobrar.turnos_abiertos_antes_de(p_fecha date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::integer FROM cuentas_por_cobrar.turnos
    WHERE empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
      AND estado = 'abierto' AND fecha_de_operacion < p_fecha;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.turnos_abiertos_antes_de(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.turnos_abiertos_antes_de(date) TO arrancar_app;
