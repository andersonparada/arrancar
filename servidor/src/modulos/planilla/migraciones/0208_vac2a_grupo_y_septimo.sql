-- VAC-2a (QA-11): el grupo quincenal y mensual descansa el domingo por omisión, y lo que falta del séptimo de una semana
-- aprobada antes de un goce se paga una sola vez.
CREATE OR REPLACE FUNCTION planilla.septimo_y_asueto_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.semana_desde, sum(l.monto),
         greatest(sum(l.cantidad) FILTER (WHERE p.tipo IN ('ordinaria', 'vacaciones')),
                  max(l.cantidad) FILTER (WHERE p.tipo NOT IN ('ordinaria', 'vacaciones')))
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.semana_desde BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
     AND (c.clave_de_sistema = 'septimo_dia'
          OR (c.clave_de_sistema = 'asueto_pagado'
              AND rc.periodo_hasta BETWEEN septimo_y_asueto_ya_pagados.desde AND septimo_y_asueto_ya_pagados.hasta
              AND rc.grupo_de_pago_id = (SELECT propia.grupo_de_pago_id FROM planilla.planillas propia
                                          WHERE propia.id = septimo_y_asueto_ya_pagados.planilla)))
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.semana_desde
   UNION ALL
  -- El primer día de incapacidad es de una fecha y de la persona, lo pagara el grupo que fuera: la tercera columna trae
  -- la fecha. El asueto con fecha (solo se guarda dentro de una suspensión) pudo ser ese primer día: va con clave propia,
  -- aparte de su suma por semana.
  SELECT rc.trabajador_id,
         CASE c.clave_de_sistema WHEN 'asueto_pagado' THEN 'asueto_en_suspension' ELSE c.clave_de_sistema END,
         l.fecha, sum(l.monto), sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND (c.clave_de_sistema = 'primer_dia_de_incapacidad' OR (c.clave_de_sistema = 'asueto_pagado' AND l.monto > 0))
     AND l.fecha BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha
   UNION ALL
  -- VAC-2a: aparte, lo del séptimo que pagó una planilla de vacaciones: la ordinaria rehecha también lo resta.
  SELECT rc.trabajador_id, 'septimo_en_vacaciones', l.semana_desde, sum(l.monto), sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND p.tipo = 'vacaciones'
     AND c.clave_de_sistema = 'septimo_dia'
     AND l.semana_desde BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
   GROUP BY rc.trabajador_id, l.semana_desde;
$$;--> statement-breakpoint
-- ¿La semana del grupo ya se usó? Con planillas calculadas, aprobadas o pagadas o goces vigentes, su ancla no se mueve.
CREATE FUNCTION planilla.grupo_con_semana_ya_usada(grupo uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.planillas p
                  WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND p.grupo_de_pago_id = grupo
                    AND p.estado IN ('calculada', 'aprobada', 'pagada'))
      OR EXISTS (SELECT 1 FROM planilla.novedades n
                  WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND n.grupo_de_pago_id = grupo
                    AND n.motivo_de_ausencia = 'vacaciones' AND n.estado = 'vigente');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.grupo_con_semana_ya_usada(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.grupo_con_semana_ya_usada(uuid) TO arrancar_app;--> statement-breakpoint
-- Las ordinarias aprobadas que no supieron de un goce (se calcularon antes de registrarlo), de los grupos de la persona.
-- Con ellas se ve qué séptimos quedaron incompletos.
CREATE FUNCTION planilla.ordinarias_antes_del_goce(trabajador uuid, desde date, hasta date, registrado timestamptz)
RETURNS TABLE (grupo_de_pago_id uuid, periodo_desde date, periodo_hasta date, fecha_de_devengo date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT p.grupo_de_pago_id, p.desde, p.hasta, p.fecha_de_devengo
    FROM planilla.planillas p
    JOIN planilla.condiciones c ON c.grupo_de_pago_id = p.grupo_de_pago_id AND c.empresa_id = p.empresa_id
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.trabajador_id = trabajador
     AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada')
     AND p.calculada_en < registrado
     AND c.vigente_desde <= p.hasta AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= p.desde)
     AND p.desde <= ordinarias_antes_del_goce.hasta + 6 AND p.hasta >= ordinarias_antes_del_goce.desde - 6
   ORDER BY p.desde;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_antes_del_goce(uuid, date, date, timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinarias_antes_del_goce(uuid, date, date, timestamptz) TO arrancar_app;--> statement-breakpoint
-- A quién admite la complementaria sin novedades: su goce «ya pagado» se registró después de calcular la ordinaria de ese
-- período, a jornal o destajo, y ninguna complementaria posterior al registro lo ha visto.
CREATE FUNCTION planilla.con_septimo_por_completar(grupo uuid, desde date, hasta date, planilla uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT n.trabajador_id
    FROM planilla.novedades n
    JOIN planilla.planillas p ON p.empresa_id = n.empresa_id AND p.grupo_de_pago_id = grupo AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.desde = con_septimo_por_completar.desde
     AND p.hasta = con_septimo_por_completar.hasta AND p.calculada_en < n.creado_en
    JOIN planilla.relaciones_laborales r ON r.trabajador_id = n.trabajador_id
    JOIN planilla.condiciones c ON c.relacion_id = r.id AND c.grupo_de_pago_id = grupo AND c.tipo_de_pago <> 'sueldo'
     AND c.vigente_desde <= p.hasta AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= p.desde)
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.motivo_de_ausencia = 'vacaciones' AND n.estado = 'vigente' AND n.pago_de_vacaciones = 'ya_pagado'
     AND n.fecha <= p.hasta AND n.fecha + (n.cantidad::integer - 1) >= p.desde - 6
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas q
                      WHERE q.empresa_id = n.empresa_id AND q.grupo_de_pago_id = grupo AND q.tipo = 'complementaria'
                        AND q.id <> con_septimo_por_completar.planilla AND q.estado IN ('aprobada', 'pagada')
                        AND q.desde = p.desde AND q.hasta = p.hasta AND q.calculada_en > n.creado_en);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.con_septimo_por_completar(uuid, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.con_septimo_por_completar(uuid, date, date, uuid) TO arrancar_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.personas_del_periodo(grupo uuid, desde date, hasta date, planilla uuid, complementaria boolean)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(DISTINCT r.trabajador_id)::integer
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.grupo_de_pago_id = grupo
     AND c.vigente_desde <= hasta
     AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= desde)
     AND r.fecha_de_inicio <= hasta
     AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= desde)
     AND greatest(c.vigente_desde, r.fecha_de_inicio, desde)
         <= least(coalesce(c.vigente_hasta, date '9999-12-31'), coalesce(r.fecha_de_fin, date '9999-12-31'), hasta)
     AND (NOT complementaria
          OR r.trabajador_id IN (SELECT planilla.con_septimo_por_completar(grupo, desde, hasta, planilla))
          OR EXISTS (
           SELECT 1 FROM planilla.novedades n
            WHERE n.trabajador_id = r.trabajador_id
              AND n.empresa_id = c.empresa_id
              AND n.estado = 'vigente'
              AND n.motivo_de_ausencia IS DISTINCT FROM 'vacaciones'
              AND n.grupo_de_pago_id = grupo
              AND n.fecha BETWEEN desde AND hasta
              AND (n.planilla_id IS NULL OR n.planilla_id = planilla)));
$$;--> statement-breakpoint
-- Al aprobar: ¿cambió lo pagado del séptimo desde que se calculó? Solo entre una planilla de vacaciones y las demás.
CREATE FUNCTION planilla.septimo_cambiado_desde_el_calculo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.planillas p
      JOIN planilla.recibos rc ON rc.planilla_id = p.id AND rc.vigente
      JOIN planilla.recibos ro ON ro.trabajador_id = rc.trabajador_id AND ro.planilla_id <> p.id
      JOIN planilla.planillas q ON q.id = ro.planilla_id
      JOIN planilla.lineas_de_recibo lo ON lo.recibo_id = ro.id
      JOIN planilla.conceptos co ON co.id = lo.concepto_id AND co.clave_de_sistema = 'septimo_dia'
     WHERE p.id = septimo_cambiado_desde_el_calculo.planilla
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (q.aprobada_en > p.calculada_en OR q.anulada_en > p.calculada_en)
       AND ((q.tipo = 'vacaciones' AND p.tipo <> 'vacaciones'
             AND lo.semana_desde + 6 BETWEEN rc.periodo_desde AND rc.periodo_hasta)
         OR (p.tipo = 'vacaciones' AND EXISTS (
               SELECT 1 FROM planilla.lineas_de_recibo lp
                WHERE lp.recibo_id = rc.id AND lp.concepto_id = lo.concepto_id AND lp.semana_desde = lo.semana_desde))));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.septimo_cambiado_desde_el_calculo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.septimo_cambiado_desde_el_calculo(uuid) TO arrancar_app;--> statement-breakpoint
-- Al anular una de vacaciones: el número de otra vigente que ya restó el séptimo que esta pagó; primero se anula esa.
CREATE FUNCTION planilla.planilla_que_resto_el_septimo(planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT min(q.numero)::integer
    FROM planilla.planillas p
    JOIN planilla.recibos rc ON rc.planilla_id = p.id AND rc.vigente
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    JOIN planilla.conceptos c ON c.id = l.concepto_id AND c.clave_de_sistema = 'septimo_dia'
    JOIN planilla.recibos ro ON ro.trabajador_id = rc.trabajador_id AND ro.planilla_id <> p.id AND ro.vigente
    JOIN planilla.planillas q ON q.id = ro.planilla_id
   WHERE p.id = planilla_que_resto_el_septimo.planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo = 'vacaciones'
     AND q.tipo IN ('ordinaria', 'complementaria') AND q.estado IN ('aprobada', 'pagada')
     AND q.calculada_en > p.aprobada_en
     AND l.semana_desde + 6 BETWEEN ro.periodo_desde AND ro.periodo_hasta;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.planilla_que_resto_el_septimo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.planilla_que_resto_el_septimo(uuid) TO arrancar_app;--> statement-breakpoint
-- Al anular una ordinaria: ¿una planilla de vacaciones completó el séptimo de alguna de sus semanas? Solo se avisa.
CREATE FUNCTION planilla.septimo_completado_en_vacaciones(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.recibos rc
      JOIN planilla.recibos rv ON rv.trabajador_id = rc.trabajador_id AND rv.vigente AND rv.planilla_id <> rc.planilla_id
      JOIN planilla.planillas v ON v.id = rv.planilla_id AND v.tipo = 'vacaciones' AND v.estado IN ('aprobada', 'pagada')
      JOIN planilla.lineas_de_recibo l ON l.recibo_id = rv.id
      JOIN planilla.conceptos c ON c.id = l.concepto_id AND c.clave_de_sistema = 'septimo_dia'
     WHERE rc.planilla_id = septimo_completado_en_vacaciones.planilla
       AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND l.semana_desde + 6 BETWEEN rc.periodo_desde AND rc.periodo_hasta);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.septimo_completado_en_vacaciones(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.septimo_completado_en_vacaciones(uuid) TO arrancar_app;--> statement-breakpoint
-- Los grupos quincenales y mensuales que nunca se usaron pasan a descansar el domingo (ancla en lunes). Con planillas
-- calculadas, aprobadas o pagadas o goces vigentes no se tocan: cambiar el corte pagaría dos veces parte de un séptimo.
UPDATE planilla.grupos_de_pago g
   SET fecha_ancla = date '2024-01-01'
 WHERE g.periodicidad IN ('quincenal', 'mensual')
   AND extract(isodow FROM g.fecha_ancla) <> 1
   AND NOT EXISTS (SELECT 1 FROM planilla.planillas p
                    WHERE p.grupo_de_pago_id = g.id AND p.estado IN ('calculada', 'aprobada', 'pagada'))
   AND NOT EXISTS (SELECT 1 FROM planilla.novedades n
                    WHERE n.grupo_de_pago_id = g.id AND n.motivo_de_ausencia = 'vacaciones' AND n.estado = 'vigente');
