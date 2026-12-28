-- VAC-2b: los pasos para anular un goce nombran cada planilla por su id, no por el número (se repite cada año), y
-- listan todas las ordinarias que saltaron sus días y los finiquitos que ya los restaron. `security definer`: la empresa
-- sale de `app.empresa_id`, sin `execute` para `public`.
DROP FUNCTION planilla.ordinaria_que_salto_el_goce(uuid);--> statement-breakpoint
-- 1. Todas las ordinarias aprobadas después de registrar el goce que calcularon sin sus días.
CREATE FUNCTION planilla.ordinarias_que_saltaron_el_goce(novedad uuid)
RETURNS TABLE (planilla_id uuid, numero integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT p.id, p.numero
    FROM planilla.novedades n
    JOIN planilla.recibos rc ON rc.empresa_id = n.empresa_id AND rc.trabajador_id = n.trabajador_id AND rc.vigente
     AND rc.periodo_desde <= n.fecha + n.cantidad::integer - 1 AND rc.periodo_hasta >= n.fecha
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.aprobada_en > n.creado_en
   WHERE n.id = novedad
     AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones <> 'con_su_sueldo'
   GROUP BY p.id, p.numero, p.desde
   ORDER BY p.desde, p.numero;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_que_saltaron_el_goce(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinarias_que_saltaron_el_goce(uuid) TO arrancar_app;--> statement-breakpoint
-- 2. Los finiquitos de `goce_ya_liquidado`, el último aprobado primero.
CREATE FUNCTION planilla.finiquitos_del_goce(trabajador uuid, dia date)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT p.id
    FROM planilla.relaciones_laborales r
    JOIN planilla.relaciones_laborales f ON f.empresa_id = r.empresa_id AND f.trabajador_id = r.trabajador_id
     AND f.fecha_de_inicio >= r.fecha_de_inicio AND f.antiguedad_desde <= dia
    JOIN planilla.recibos rc ON rc.relacion_id = f.id AND rc.vigente AND rc.tipo_de_planilla = 'finiquito'
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.trabajador_id = trabajador
     AND r.fecha_de_inicio <= dia AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= dia)
   GROUP BY p.id
   ORDER BY max(p.aprobada_en) DESC;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.finiquitos_del_goce(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.finiquitos_del_goce(uuid, date) TO arrancar_app;--> statement-breakpoint
-- 3. Número, año, estado y pagos de las planillas citadas, aunque quien pregunta no las vea por su alcance.
CREATE FUNCTION planilla.planillas_citadas(ids uuid[])
RETURNS TABLE (id uuid, numero integer, anio integer, tipo text, estado text, con_pagos boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT p.id, p.numero, p.anio::integer, p.tipo, p.estado,
         EXISTS (SELECT 1 FROM planilla.recibos rc
                   JOIN planilla.pagos_de_recibos g ON g.recibo_id = rc.id AND g.vigente
                  WHERE rc.planilla_id = p.id)
    FROM planilla.planillas p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.id = ANY (ids) AND p.estado IN ('calculada', 'aprobada', 'pagada')
   ORDER BY array_position(ids, p.id);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.planillas_citadas(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.planillas_citadas(uuid[]) TO arrancar_app;--> statement-breakpoint
-- 4. Lo ya restado por otras dice además cuál planilla es.
DROP FUNCTION planilla.pagos_ya_restados_por_otras(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.pagos_ya_restados_por_otras(planilla uuid)
RETURNS TABLE (numero integer, tipo text, trabajador_id uuid, prestacion text, planilla_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT b.numero, b.tipo, rb.trabajador_id, c.prestacion, b.id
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
  SELECT b.numero, b.tipo, rb.trabajador_id, 'vacaciones', b.id
    FROM planilla.planillas a
    JOIN planilla.recibos ra ON ra.planilla_id = a.id AND ra.vigente
    JOIN planilla.recibos rb ON rb.relacion_id = ra.relacion_id AND rb.vigente AND rb.planilla_id <> a.id
    JOIN planilla.planillas b ON b.id = rb.planilla_id AND b.tipo = 'finiquito'
     AND b.estado IN ('aprobada', 'pagada') AND b.aprobada_en > a.aprobada_en
   WHERE a.id = planilla AND a.tipo = 'vacaciones'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   ORDER BY 1, 2;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pagos_ya_restados_por_otras(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.pagos_ya_restados_por_otras(uuid) TO arrancar_app;
