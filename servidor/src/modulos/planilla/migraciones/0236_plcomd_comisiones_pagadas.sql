-- PL-COM-d: las comisiones y el asueto de comisión ya pagados, de cualquier grupo y tipo de planilla. El asueto sale del
-- período en que se ganó la comisión, que puede haberse pagado en varias planillas y de otros grupos, que la seguridad por
-- alcance ocultaría a quien calcula.
CREATE FUNCTION planilla.comisiones_y_asuetos_pagados(la_planilla uuid, trabajadores uuid[], desde_el date)
RETURNS TABLE (trabajador_id uuid, es_asueto boolean, fecha date, monto numeric, periodo_desde date, periodo_hasta date,
               detalle jsonb, sin_asueto boolean, aprobada_en timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema IS NOT DISTINCT FROM 'asueto_de_comision', l.fecha_del_asueto, l.monto,
         rc.periodo_desde, rc.periodo_hasta, n.comision, rc.avisos @> '[{"codigo":"comision_sin_asueto"}]'::jsonb,
         p.aprobada_en
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
    LEFT JOIN planilla.novedades n ON n.id = l.novedad_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> la_planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND ((c.clave_de_sistema = 'asueto_de_comision' AND l.fecha_del_asueto >= desde_el)
          OR (l.naturaleza = 'comision' AND l.monto > 0 AND rc.periodo_hasta >= desde_el
              AND coalesce(c.clave_de_sistema, '') NOT IN
                  ('septimo_de_comision', 'asueto_de_comision', 'complemento_de_comision')));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.comisiones_y_asuetos_pagados(uuid, uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.comisiones_y_asuetos_pagados(uuid, uuid[], date) TO arrancar_app;
