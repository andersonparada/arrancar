-- PL-11c: una planilla aprobada solo llevó la mano de obra a las siembras si dejó costo en alguna; el trabajo común del
-- campo (sin siembra) va a la bolsa y no cuenta. Misma función de la 0081, con esa condición.
CREATE OR REPLACE FUNCTION cultivos.ultimo_dia_de_planilla_sin_costo()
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
       SELECT 1 FROM cultivos.costos_de_planilla c
        WHERE c.planilla_id = p.id AND c.empresa_id = p.empresa_id AND c.ciclo_id IS NOT NULL);
$$;--> statement-breakpoint
-- Para que ningún jornal se cuente dos veces al fijar desde cuándo salen de Planilla: el último con jornales anotado en
-- Cultivos y el primero anotado en «El día de la cuadrilla», de toda la empresa (también las fincas que no se ven).
CREATE FUNCTION cultivos.jornales_anotados_de_la_empresa()
RETURNS TABLE (ultimo_de_cultivos date, primero_del_dia date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.max(l.fecha) FILTER (WHERE l.origen_de_jornales = 'cultivos' AND l.jornales > 0),
         pg_catalog.min(l.fecha) FILTER (WHERE l.origen_de_jornales = 'planilla')
    FROM cultivos.labores l
   WHERE l.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND l.estado = 'vigente';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION cultivos.jornales_anotados_de_la_empresa() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.jornales_anotados_de_la_empresa() TO arrancar_app;
