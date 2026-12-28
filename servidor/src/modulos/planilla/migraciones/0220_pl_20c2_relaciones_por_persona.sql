-- PL-20c-2: el alcance de la planilla de una prestación se compara por personas, no por cantidad. Con dos traslados
-- cruzados los totales coinciden aunque las personas no sean las mismas.
DROP FUNCTION planilla.relaciones_de_prestacion(uuid, date);--> statement-breakpoint

CREATE FUNCTION planilla.relaciones_de_prestacion(grupo uuid, cierre date)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT r.id
    FROM planilla.relaciones_laborales r
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.fecha_de_inicio <= cierre
     AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin > cierre)
     AND (SELECT c.grupo_de_pago_id FROM planilla.condiciones c
           WHERE c.relacion_id = r.id AND c.vigente_desde <= cierre
           ORDER BY c.vigente_desde DESC, c.id DESC LIMIT 1) = grupo;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.relaciones_de_prestacion(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.relaciones_de_prestacion(uuid, date) TO arrancar_app;
