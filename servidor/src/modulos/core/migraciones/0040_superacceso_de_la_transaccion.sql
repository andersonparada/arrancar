-- PL-0a (docs/modulos/diseno-planilla.md §3.4, S3): las tablas de parámetros legales son de toda la instalación y solo
-- las agrega soporte. La política de `insert` pregunta, con esta función del dueño, si el usuario de la transacción
-- (`app.usuario_id`, que fija la unidad de trabajo) es superacceso; un disparador impide que `arrancar_app` se
-- promueva. No recibe parámetros: el usuario sale de la transacción.
CREATE FUNCTION core.es_superacceso_de_la_transaccion()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, core
AS $$
  SELECT coalesce(
    (SELECT u.es_superacceso FROM core.usuarios u WHERE u.id = nullif(current_setting('app.usuario_id', true), '')::uuid),
    false
  )
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION core.es_superacceso_de_la_transaccion() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.es_superacceso_de_la_transaccion() TO arrancar_app;
