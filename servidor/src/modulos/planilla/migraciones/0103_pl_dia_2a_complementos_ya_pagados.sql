-- PL-DIA-2a: lo que las otras planillas aprobadas o pagadas ya pagaron de complementos por fecha trabajada: la
-- complementaria paga solo la diferencia y nunca descuenta (diseno-dia-de-la-cuadrilla.md §4.4). Gemela de
-- septimo_y_asueto_ya_pagados.
CREATE FUNCTION planilla.complementos_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, fecha date, monto numeric, tiempo_perdido numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.fecha, pg_catalog.sum(l.monto),
         pg_catalog.sum(coalesce(l.tiempo_perdido, 0))
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND c.clave_de_sistema IN ('complemento_salario_minimo', 'complemento_al_jornal')
     AND l.fecha BETWEEN desde AND hasta
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.complementos_ya_pagados(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.complementos_ya_pagados(uuid, uuid[], date, date) TO arrancar_app;
