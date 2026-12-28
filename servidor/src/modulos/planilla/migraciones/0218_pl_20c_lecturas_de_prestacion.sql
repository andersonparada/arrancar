-- PL-20c: lo que la planilla de Bono 14 lee sin limitar por alcance.

-- Cuántas relaciones entran en la planilla de una prestación de un grupo: siguen al cierre del período y su condición de
-- ese día es del grupo. Calcular exige verlas todas.
CREATE FUNCTION planilla.relaciones_de_prestacion(grupo uuid, cierre date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)::integer
    FROM planilla.relaciones_laborales r
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.fecha_de_inicio <= cierre
     AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin > cierre)
     AND (SELECT c.grupo_de_pago_id FROM planilla.condiciones c
           WHERE c.relacion_id = r.id AND c.vigente_desde <= cierre
           ORDER BY c.vigente_desde DESC, c.id DESC LIMIT 1) = grupo;
$$;--> statement-breakpoint

-- Quiénes tienen parte del rango sin planilla ordinaria aprobada, en cualquier grupo en que estuvieron: una ordinaria o
-- complementaria de ese grupo sigue sin aprobar, o la última aprobada no llega al final de su tiempo en él.
CREATE FUNCTION planilla.sin_ordinaria_aprobada(trabajadores uuid[], primer_dia date, ultimo_dia date)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH tramos AS (
    SELECT r.trabajador_id, c.grupo_de_pago_id AS grupo,
           greatest(c.vigente_desde, r.fecha_de_inicio, primer_dia) AS inicio,
           least(coalesce(lead(c.vigente_desde) OVER (PARTITION BY r.id ORDER BY c.vigente_desde, c.id) - 1, ultimo_dia),
                 coalesce(r.fecha_de_fin, ultimo_dia), ultimo_dia) AS fin
      FROM planilla.relaciones_laborales r
      JOIN planilla.condiciones c ON c.relacion_id = r.id
     WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND r.trabajador_id = ANY (trabajadores)
  )
  SELECT DISTINCT t.trabajador_id
    FROM tramos t
   WHERE t.inicio <= t.fin
     AND (EXISTS (
            SELECT 1 FROM planilla.planillas p
             WHERE p.grupo_de_pago_id = t.grupo AND p.tipo IN ('ordinaria', 'complementaria')
               AND p.estado IN ('borrador', 'calculada') AND p.desde <= t.fin AND p.hasta >= t.inicio)
          OR NOT EXISTS (
            SELECT 1 FROM planilla.planillas p
             WHERE p.grupo_de_pago_id = t.grupo AND p.tipo = 'ordinaria'
               AND p.estado IN ('aprobada', 'pagada') AND p.hasta >= t.fin));
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.relaciones_de_prestacion(uuid, date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.sin_ordinaria_aprobada(uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.relaciones_de_prestacion(uuid, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.sin_ordinaria_aprobada(uuid[], date, date) TO arrancar_app;
