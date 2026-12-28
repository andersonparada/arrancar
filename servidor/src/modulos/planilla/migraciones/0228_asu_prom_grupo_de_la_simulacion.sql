-- ASU-PROM: el grupo de la planilla llega por parámetro. La complementaria que se simula para avisar lo pagado de menos
-- todavía no existe en la base: buscando en ella su grupo, ningún asueto contaba como pagado.

DROP FUNCTION planilla.septimo_y_asueto_ya_pagados(uuid, uuid[], date, date);--> statement-breakpoint
CREATE FUNCTION planilla.septimo_y_asueto_ya_pagados(
  planilla uuid, trabajadores uuid[], desde date, hasta date, grupo uuid)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  -- El asueto que dice qué día paga va por esa fecha, con clave propia; lo demás, por semana.
  SELECT rc.trabajador_id,
         CASE WHEN l.fecha_del_asueto IS NULL THEN c.clave_de_sistema ELSE 'asueto_de_fecha' END,
         coalesce(l.fecha_del_asueto, l.semana_desde), sum(l.monto),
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
              AND rc.grupo_de_pago_id = septimo_y_asueto_ya_pagados.grupo))
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha_del_asueto, l.semana_desde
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
REVOKE EXECUTE ON FUNCTION planilla.septimo_y_asueto_ya_pagados(uuid, uuid[], date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.septimo_y_asueto_ya_pagados(uuid, uuid[], date, date, uuid) TO arrancar_app;
