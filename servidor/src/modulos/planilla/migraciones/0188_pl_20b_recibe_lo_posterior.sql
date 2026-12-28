-- PL-20b: la regla de a qué relación cuenta lo pagado después del cierre del período también la necesita el cálculo para las
-- novedades de la propia planilla. La aplicación la llama, sin que el alcance esconda relaciones y solo de su empresa.
CREATE OR REPLACE FUNCTION planilla.relacion_que_recibe_lo_posterior(pagadora uuid, inicio_del_periodo date)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT o.id
    FROM planilla.relaciones_laborales p
    JOIN planilla.relaciones_laborales o ON o.empresa_id = p.empresa_id AND o.trabajador_id = p.trabajador_id
   CROSS JOIN LATERAL (SELECT (inicio_del_periodo + interval '1 year' - interval '1 day')::date AS fin) periodo
   WHERE p.id = pagadora
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.fecha_de_inicio > periodo.fin
     AND o.fecha_de_inicio <= periodo.fin
     AND coalesce(o.fecha_de_fin, date '9999-12-31') >= inicio_del_periodo
   ORDER BY o.fecha_de_inicio DESC
   LIMIT 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.relacion_que_recibe_lo_posterior(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.relacion_que_recibe_lo_posterior(uuid, date) TO arrancar_app;
