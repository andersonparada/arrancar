-- CXC-4: el reporte «Cobrado sin caja ni banco» dice quién autorizó cada devolución (§24.8-E.5).
--
-- `autorizaciones_de_caja` solo se ve en las cajas asignadas al usuario (la directa no la tiene nadie), así que quien lee
-- el reporte no vería el nombre. La consulta corre como el dueño (`security definer`, sin RLS), con `search_path` vacío;
-- la empresa sale de `app.empresa_id`, nunca de un parámetro, y solo devuelve quién autorizó.
CREATE FUNCTION cuentas_por_cobrar.autorizadora_de_operacion(p_autorizacion uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT a.autorizada_por
    FROM cuentas_por_cobrar.autorizaciones_de_caja a
   WHERE a.id = p_autorizacion
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.autorizadora_de_operacion(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.autorizadora_de_operacion(uuid) TO arrancar_app;
