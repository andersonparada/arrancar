-- ENERO-1 y ENERO-2: el historial dice a nombre de qué relación está cada recibo y, si pagó además otra de la persona
-- (quien se fue y volvió en el mismo período), los días de cada una, para repartir lo ganado entre ellos.
ALTER TABLE "planilla"."recibos" ADD COLUMN "tramos_cubiertos" jsonb;--> statement-breakpoint
DROP FUNCTION planilla.historial_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.historial_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, relacion_id uuid, periodo_desde date, periodo_hasta date, base_ordinaria numeric,
  base_vacaciones numeric, tramos_cubiertos jsonb)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, rc.relacion_id, rc.periodo_desde, rc.periodo_hasta, rc.base_ordinaria, rc.base_vacaciones,
         rc.tramos_cubiertos
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.tipo_de_planilla IN ('ordinaria', 'complementaria');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) TO arrancar_app;
