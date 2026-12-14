-- Lo que las otras planillas aprobadas o pagadas ya pagaron de séptimo y de asueto por semana de trabajo: la complementaria
-- paga solo la diferencia (diseno-planilla.md §24). Suma el monto y toma la mayor cantidad (laborados en el séptimo).
CREATE FUNCTION planilla.septimo_y_asueto_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.semana_desde, sum(l.monto), max(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.periodo_hasta BETWEEN desde AND hasta
     AND c.clave_de_sistema IN ('septimo_dia', 'asueto_pagado')
     AND l.semana_desde IS NOT NULL
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.semana_desde;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.septimo_y_asueto_ya_pagados(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.septimo_y_asueto_ya_pagados(uuid, uuid[], date, date) TO arrancar_app;
