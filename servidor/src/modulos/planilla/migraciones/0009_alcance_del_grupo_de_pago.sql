-- PARA REVISION DE SEGURIDAD (S12, diseño §5.10 y §5.24): ¿el grupo de pago lo usan condiciones de una localidad distinta de la
-- dada? Quien fija la localidad de un grupo puede tener acceso a una sola localidad y no ver las condiciones de las demás
-- (RLS de localidad): la revisión tiene que ser independiente de su alcance. La empresa sale de `app.empresa_id`, nunca de un
-- parámetro; devuelve solo un booleano (ni condición, ni trabajador, ni localidad).
CREATE FUNCTION planilla.grupo_con_condiciones_de_otra_localidad(grupo uuid, localidad uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.condiciones c
     WHERE c.grupo_de_pago_id = grupo
       AND c.localidad_id <> localidad
       AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  );
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.grupo_con_condiciones_de_otra_localidad(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.grupo_con_condiciones_de_otra_localidad(uuid, uuid) TO arrancar_app;
