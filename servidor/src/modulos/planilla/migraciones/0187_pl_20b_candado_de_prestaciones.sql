-- PL-20b (docs/modulos/diseno-planilla.md, PL-20): que un aguinaldo o un Bono 14 no se paguen dos veces.
-- 1. El candado de las personas de una planilla, sin limitar por alcance, en orden de id y sin frenar las llaves foráneas.
CREATE FUNCTION planilla.bloquear_personas_de_la_planilla(planilla uuid)
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*) FROM (
    SELECT t.id FROM planilla.trabajadores t
     WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND t.id IN (SELECT rc.trabajador_id FROM planilla.recibos rc
                     WHERE rc.planilla_id = planilla AND rc.empresa_id = t.empresa_id)
     ORDER BY t.id
       FOR NO KEY UPDATE) personas;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.bloquear_personas_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.bloquear_personas_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint
-- 2. A qué relación se le resta un pago de aguinaldo o Bono 14 que hizo otra que empezó cuando el período ya había
-- cerrado: solo a una, la más reciente de las que lo tocan (nulo si el pago no es posterior o ninguna lo toca). Es el único
-- lugar de la regla: la usan el historial (pago a mano, finiquito y nueva lectura al aprobar) y la anulación.
CREATE FUNCTION planilla.relacion_que_recibe_lo_posterior(pagadora uuid, inicio_del_periodo date)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT o.id
    FROM planilla.relaciones_laborales p
    JOIN planilla.relaciones_laborales o ON o.empresa_id = p.empresa_id AND o.trabajador_id = p.trabajador_id
   CROSS JOIN LATERAL (SELECT (inicio_del_periodo + interval '1 year' - interval '1 day')::date AS fin) periodo
   WHERE p.id = pagadora
     AND p.fecha_de_inicio > periodo.fin
     AND o.fecha_de_inicio <= periodo.fin
     AND coalesce(o.fecha_de_fin, date '9999-12-31') >= inicio_del_periodo
   ORDER BY o.fecha_de_inicio DESC
   LIMIT 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.relacion_que_recibe_lo_posterior(uuid, date) FROM PUBLIC;--> statement-breakpoint
-- 3. Lo pagado sale además con la relación a la que cuenta si la que lo pagó empezó después del cierre del período.
DROP FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric, origen text, relacion_id uuid, cuenta_para uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto,
         CASE WHEN l.naturaleza = 'vacaciones_compensadas'
              THEN coalesce((SELECT (c.parametros->>'diasPagados')::numeric FROM planilla.computos_de_finiquito c
                              WHERE c.recibo_id = rc.id AND c.prestacion = 'vacaciones'), 0)
              ELSE l.cantidad END,
         l.origen, rc.relacion_id,
         -- Una línea sin período (un concepto fijo antiguo) paga el que ya había empezado al terminar su recibo (§26.6).
         CASE WHEN l.naturaleza IN ('aguinaldo', 'bono_14') THEN planilla.relacion_que_recibe_lo_posterior(rc.relacion_id,
           coalesce(l.periodo_de_prestacion, CASE l.naturaleza
             WHEN 'bono_14' THEN (date_trunc('year', rc.periodo_hasta - interval '6 months') + interval '6 months')::date
             ELSE (date_trunc('year', rc.periodo_hasta - interval '11 months') + interval '11 months')::date END)) END
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.naturaleza IN ('aguinaldo', 'bono_14', 'vacaciones_gozadas', 'vacaciones_compensadas', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
-- 4. Las planillas aprobadas después que ya restaron (en su cómputo) un pago de aguinaldo o Bono 14 de esta, de la misma
-- cadena de antigüedad o por haberse pagado después del cierre del período. Sin limitar por alcance: quien anula puede no
-- ver la otra planilla.
CREATE FUNCTION planilla.pagos_ya_restados_por_otras(planilla uuid)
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
   ORDER BY b.numero, b.tipo;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pagos_ya_restados_por_otras(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.pagos_ya_restados_por_otras(uuid) TO arrancar_app;
