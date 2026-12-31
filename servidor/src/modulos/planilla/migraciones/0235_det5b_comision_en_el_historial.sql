-- DET-5B: el historial del finiquito y de las vacaciones dice cuánto de cada recibo fue comisión (con su día de descanso y
-- su asueto). Con eso, solo a quien gana comisión se le promedia distinto cuando falta historia.
DROP FUNCTION planilla.historial_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.historial_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, relacion_id uuid, periodo_desde date, periodo_hasta date, base_ordinaria numeric,
  base_vacaciones numeric, tramos_cubiertos jsonb, gozado numeric, comision numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, rc.relacion_id, rc.periodo_desde, rc.periodo_hasta, rc.base_ordinaria, rc.base_vacaciones,
         rc.tramos_cubiertos,
         coalesce((SELECT sum(l.monto) FROM planilla.lineas_de_recibo l
                    WHERE l.recibo_id = rc.id AND l.naturaleza = 'vacaciones_gozadas'), 0),
         coalesce((SELECT sum(l.monto) FROM planilla.lineas_de_recibo l
                    WHERE l.recibo_id = rc.id AND l.naturaleza = 'comision'), 0)
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.tipo_de_planilla IN ('ordinaria', 'complementaria', 'vacaciones');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) TO arrancar_app;
