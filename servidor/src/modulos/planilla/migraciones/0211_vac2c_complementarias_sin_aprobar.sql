-- VAC-2c: los pasos para anular un goce ponen antes la complementaria sin aprobar, que no deja anular su ordinaria.
-- `planillas_citadas` no la trae si está en borrador. `security definer`: la empresa sale de `app.empresa_id`, sin
-- `execute` para `public`.
CREATE FUNCTION planilla.complementarias_sin_aprobar(originales uuid[])
RETURNS TABLE (original_id uuid, id uuid, numero integer, anio integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT q.complementa_a, q.id, q.numero, q.anio::integer
    FROM planilla.planillas q
   WHERE q.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND q.complementa_a = ANY (originales)
     AND q.tipo = 'complementaria' AND q.estado IN ('borrador', 'calculada');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.complementarias_sin_aprobar(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.complementarias_sin_aprobar(uuid[]) TO arrancar_app;
