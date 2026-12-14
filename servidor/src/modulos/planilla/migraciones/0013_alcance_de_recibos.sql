-- PL-6 (docs/modulos/diseno-planilla.md §10.1): calcular, aprobar o anular una planilla exige ver TODOS sus recibos. Con
-- RLS de localidad y grupo, quien ve solo una parte no puede saber cuántos hay; esta función cuenta los de la planilla sin
-- limitar por alcance. La empresa sale de `app.empresa_id`, nunca de un parámetro, y devuelve solo un número (ni recibo, ni
-- persona, ni localidad): quien llama compara con los que ve.
CREATE FUNCTION planilla.recibos_de_la_planilla(planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer FROM planilla.recibos r
   WHERE r.planilla_id = planilla
     AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.recibos_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.recibos_de_la_planilla(uuid) TO arrancar_app;
