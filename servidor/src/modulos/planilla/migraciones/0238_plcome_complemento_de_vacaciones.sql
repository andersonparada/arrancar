-- PL-COM-e: el complemento de las vacaciones «con su sueldo» (CT art. 134). El historial dice cuánto sueldo pagó cada
-- recibo y en cuántos días; la planilla de vacaciones también toma esos goces y el finiquito, los que sigan sin completar.
-- Las funciones `security definer` toman la empresa de `app.empresa_id` y no tienen `execute` para `public`.
DROP FUNCTION planilla.historial_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.historial_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, relacion_id uuid, periodo_desde date, periodo_hasta date, base_ordinaria numeric,
  base_vacaciones numeric, tramos_cubiertos jsonb, gozado numeric, comision numeric, sueldo numeric, dias_pagados numeric)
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
                    WHERE l.recibo_id = rc.id AND l.naturaleza = 'comision'), 0),
         -- Lo que baja con un goce: el sueldo y la bonificación voluntaria de la condición, no lo anotado.
         coalesce((SELECT sum(l.monto) FROM planilla.lineas_de_recibo l
                    WHERE l.recibo_id = rc.id AND l.novedad_id IS NULL
                      AND l.naturaleza IN ('salario_ordinario', 'bonificacion_voluntaria')
                      AND rc.tipo_de_planilla IN ('ordinaria', 'complementaria')), 0),
         rc.dias_pagados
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
GRANT EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.goces_por_pagar(grupo uuid, desde date, hasta date, planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)::integer
    FROM planilla.novedades n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.grupo_de_pago_id = grupo AND n.estado = 'vigente'
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones IN ('planilla', 'con_su_sueldo')
     AND n.fecha BETWEEN desde AND hasta
     AND (n.planilla_id IS NULL OR n.planilla_id = planilla);
$$;--> statement-breakpoint
-- Los goces «con su sueldo» cuyo complemento no tomó otra planilla: el finiquito los completa si hace falta.
CREATE FUNCTION planilla.goces_por_completar(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, novedad_id uuid, primer_dia date, ultimo_dia date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id, n.id, n.fecha, n.fecha + n.cantidad::integer - 1
    FROM planilla.novedades n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores) AND n.estado = 'vigente'
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones = 'con_su_sueldo'
     AND (n.planilla_id IS NULL OR n.planilla_id = planilla)
   ORDER BY n.fecha, n.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goces_por_completar(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goces_por_completar(uuid, uuid[]) TO arrancar_app;
