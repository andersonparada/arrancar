-- PL-11b, revisión: anular una planilla exige ver todos los cargos que hizo en las siembras y en la bolsa. Con RLS de
-- localidad no se sabe cuántos hay: esta función los cuenta sin limitar por alcance. La empresa sale de `app.empresa_id` y
-- solo devuelve un número, como `planilla.recibos_de_la_planilla`.
CREATE FUNCTION cultivos.cargos_vigentes_de_la_planilla(planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT count(*)::integer FROM cultivos.costos_de_planilla c
   WHERE c.planilla_id = planilla AND c.tipo = 'cargo'
     AND c.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND NOT EXISTS (
       SELECT 1 FROM cultivos.costos_de_planilla r
        WHERE r.planilla_id = c.planilla_id AND r.empresa_id = c.empresa_id AND r.labor_del_dia_id = c.labor_del_dia_id
          AND r.labor_id IS NOT DISTINCT FROM c.labor_id AND r.tipo = 'reversa');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION cultivos.cargos_vigentes_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cargos_vigentes_de_la_planilla(uuid) TO arrancar_app;
