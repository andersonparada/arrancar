-- IC-12 (docs/modulos/diseno-impresion-de-cheques.md §13.3, S-3): candado en la base para las tablas de la instalación
-- que solo el superacceso puede agregar (las versiones de las plantillas de cheque). `true` solo si el usuario de la
-- transacción (`app.usuario_id`) tiene `es_superacceso`. `arrancar_app` no puede crear superaccesos (disparador
-- `core.proteger_superacceso`), así que la aplicación no puede volverse superacceso por su cuenta.
CREATE FUNCTION core.transaccion_de_superacceso()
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
REVOKE EXECUTE ON FUNCTION core.transaccion_de_superacceso() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.transaccion_de_superacceso() TO arrancar_app;
