-- GOCE-1b (docs/modulos/planes-2026-12-28/GOCE-DE-VACACIONES.md): la planilla de vacaciones. Las funciones
-- `security definer` toman la empresa de `app.empresa_id`, nunca de un parámetro, y no tienen `execute` para `public`.
-- 1. Las ordinarias que ya calcularon o pagaron días de una persona: un goce sobre ellos se pagaría dos veces.
CREATE FUNCTION planilla.ordinarias_del_goce(trabajador uuid, desde date, hasta date)
RETURNS TABLE (numero integer, estado text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT p.numero, p.estado
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = trabajador
     AND rc.vigente
     AND rc.periodo_desde <= ordinarias_del_goce.hasta AND rc.periodo_hasta >= ordinarias_del_goce.desde
     AND ((p.tipo = 'ordinaria' AND p.estado IN ('calculada', 'aprobada', 'pagada'))
          OR (p.tipo = 'complementaria' AND p.estado = 'calculada'))
   ORDER BY 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) TO arrancar_app;--> statement-breakpoint
-- 2. Cuántos goces paga una planilla de vacaciones, sin limitar por alcance.
CREATE FUNCTION planilla.goces_por_pagar(grupo uuid, desde date, hasta date, planilla uuid)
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
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones = 'planilla'
     AND n.fecha BETWEEN desde AND hasta
     AND (n.planilla_id IS NULL OR n.planilla_id = planilla);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goces_por_pagar(uuid, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goces_por_pagar(uuid, date, date, uuid) TO arrancar_app;--> statement-breakpoint
-- 3. Quién está de vacaciones en el rango sin que su pago esté aprobado.
CREATE FUNCTION planilla.goces_sin_pagar(trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT n.trabajador_id
    FROM planilla.novedades n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores) AND n.estado = 'vigente'
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones = 'planilla'
     AND n.fecha <= goces_sin_pagar.hasta AND n.fecha + n.cantidad::integer - 1 >= goces_sin_pagar.desde
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas p
                      WHERE p.id = n.planilla_id AND p.estado IN ('aprobada', 'pagada'));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goces_sin_pagar(uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goces_sin_pagar(uuid[], date, date) TO arrancar_app;--> statement-breakpoint
-- 4. Los goces «con su sueldo», que todavía no cargan la provisión de vacaciones: para avisarlo en la cuadratura.
CREATE FUNCTION planilla.goces_con_su_sueldo(hasta date)
RETURNS TABLE (personas integer, dias numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(DISTINCT n.trabajador_id)::integer, coalesce(sum(n.dias_habiles), 0)
    FROM planilla.novedades n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.estado = 'vigente' AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones = 'con_su_sueldo'
     AND n.fecha <= hasta;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goces_con_su_sueldo(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goces_con_su_sueldo(date) TO arrancar_app;--> statement-breakpoint
-- 5. La bonificación de un goce que cruza de mes cuenta en el mes de cada línea (su fecha), no en el fin del recibo.
CREATE OR REPLACE FUNCTION planilla.aplicado_en_el_mes(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, concepto_id uuid, monto numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, l.concepto_id, sum(l.monto)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND coalesce(CASE WHEN rc.tipo_de_planilla = 'vacaciones' THEN l.fecha END, rc.periodo_hasta) BETWEEN desde AND hasta
   GROUP BY rc.trabajador_id, l.concepto_id;
$$;--> statement-breakpoint
-- 6. No se anula un goce que un finiquito aprobado ya restó.
CREATE OR REPLACE FUNCTION planilla.pagos_ya_restados_por_otras(planilla uuid)
RETURNS TABLE (numero integer, tipo text, trabajador_id uuid, prestacion text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT b.numero, b.tipo, rb.trabajador_id, c.prestacion
    FROM planilla.planillas a
    JOIN planilla.recibos ra ON ra.planilla_id = a.id AND ra.vigente
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = ra.id AND l.naturaleza IN ('aguinaldo', 'bono_14')
    JOIN planilla.relaciones_laborales va ON va.id = ra.relacion_id
    JOIN planilla.recibos rb ON rb.trabajador_id = ra.trabajador_id AND rb.vigente AND rb.planilla_id <> a.id
    JOIN planilla.planillas b ON b.id = rb.planilla_id
     AND b.estado IN ('aprobada', 'pagada') AND b.aprobada_en > a.aprobada_en
    JOIN planilla.computos_de_finiquito c ON c.recibo_id = rb.id AND c.prestacion = l.naturaleza AND c.ya_pagado > 0
     -- Una línea sin período (un concepto fijo antiguo) paga el que ya había empezado al terminar su recibo (§26.6).
     AND c.periodo_de_prestacion = coalesce(l.periodo_de_prestacion, CASE l.naturaleza
           WHEN 'bono_14' THEN (date_trunc('year', ra.periodo_hasta - interval '6 months') + interval '6 months')::date
           ELSE (date_trunc('year', ra.periodo_hasta - interval '11 months') + interval '11 months')::date END)
    JOIN planilla.relaciones_laborales vb ON vb.id = rb.relacion_id
   WHERE a.id = planilla
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND (va.id = vb.id
          OR (va.fecha_de_inicio < vb.fecha_de_inicio AND va.fecha_de_fin >= vb.antiguedad_desde)
          OR (va.fecha_de_inicio > vb.fecha_de_inicio
              AND va.antiguedad_desde <= coalesce(vb.fecha_de_fin, date '9999-12-31'))
          OR vb.id = planilla.relacion_que_recibe_lo_posterior(va.id, c.periodo_de_prestacion))
   UNION
  -- Un finiquito aprobado después ya restó del derecho los goces que esta planilla de vacaciones pagó.
  SELECT b.numero, b.tipo, rb.trabajador_id, 'vacaciones'
    FROM planilla.planillas a
    JOIN planilla.recibos ra ON ra.planilla_id = a.id AND ra.vigente
    JOIN planilla.recibos rb ON rb.relacion_id = ra.relacion_id AND rb.vigente AND rb.planilla_id <> a.id
    JOIN planilla.planillas b ON b.id = rb.planilla_id AND b.tipo = 'finiquito'
     AND b.estado IN ('aprobada', 'pagada') AND b.aprobada_en > a.aprobada_en
   WHERE a.id = planilla AND a.tipo = 'vacaciones'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   ORDER BY 1, 2;
$$;
