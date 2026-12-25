-- PL-11c: «De Planilla» no puede empezar antes del día siguiente a la última planilla aprobada cuya mano de obra no llegó
-- a las siembras. Quien lo configura puede no ver todos los grupos de pago: la función los mira sin limitar por alcance.
-- La empresa sale de `app.empresa_id` y solo devuelve una fecha.
CREATE FUNCTION cultivos.ultimo_dia_de_planilla_sin_costo()
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.max(p.hasta) FROM planilla.planillas p
   WHERE p.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND p.estado IN ('aprobada', 'pagada')
     AND NOT EXISTS (
       SELECT 1 FROM cultivos.costos_de_planilla c WHERE c.planilla_id = p.id AND c.empresa_id = p.empresa_id);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION cultivos.ultimo_dia_de_planilla_sin_costo() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ultimo_dia_de_planilla_sin_costo() TO arrancar_app;
