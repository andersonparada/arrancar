-- PL-COM-d: lo que otras planillas cambian del asueto de la comisión. La función de lo ya pagado deja de decir cuándo se
-- aprobó; qué cambió después de calcular y qué períodos ya aprobó una ordinaria salen de dos funciones propias.
DROP FUNCTION planilla.comisiones_y_asuetos_pagados(uuid, uuid[], date);--> statement-breakpoint
CREATE FUNCTION planilla.comisiones_y_asuetos_pagados(la_planilla uuid, trabajadores uuid[], desde_el date)
RETURNS TABLE (trabajador_id uuid, es_asueto boolean, fecha date, monto numeric, periodo_desde date, periodo_hasta date,
               detalle jsonb, sin_asueto boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema IS NOT DISTINCT FROM 'asueto_de_comision', l.fecha_del_asueto, l.monto,
         rc.periodo_desde, rc.periodo_hasta, n.comision, rc.avisos @> '[{"codigo":"comision_sin_asueto"}]'::jsonb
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
GRANT EXECUTE ON FUNCTION planilla.comisiones_y_asuetos_pagados(uuid, uuid[], date) TO arrancar_app;--> statement-breakpoint
CREATE FUNCTION planilla.periodos_ordinarios_aprobados(la_planilla uuid, trabajadores uuid[], desde_el date)
RETURNS TABLE (trabajador_id uuid, desde date, hasta date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, rc.periodo_desde, rc.periodo_hasta
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> la_planilla
     AND rc.vigente
     AND rc.periodo_hasta >= desde_el
     AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.periodos_ordinarios_aprobados(uuid, uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.periodos_ordinarios_aprobados(uuid, uuid[], date) TO arrancar_app;--> statement-breakpoint
-- De la planilla, quienes ganan comisión y tienen otra aprobada o anulada desde que se calculó (su asueto pudo cambiar)
-- y si alguna de las aprobadas pagó el asueto de un día que esta también paga.
CREATE FUNCTION planilla.con_comisiones_cambiadas(la_planilla uuid, desde_cuando timestamptz)
RETURNS TABLE (trabajador_id uuid, mismo_asueto boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT propio.trabajador_id, bool_or(p.estado <> 'anulada' AND EXISTS (
           SELECT 1 FROM planilla.lineas_de_recibo mia JOIN planilla.lineas_de_recibo otra
                    ON otra.fecha_del_asueto = mia.fecha_del_asueto
            WHERE mia.recibo_id = propio.id AND otra.recibo_id = rc.id))
    FROM planilla.recibos propio
    JOIN planilla.recibos rc ON rc.trabajador_id = propio.trabajador_id AND rc.planilla_id <> propio.planilla_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE propio.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.empresa_id = propio.empresa_id
     AND propio.planilla_id = la_planilla
     AND ((p.estado IN ('aprobada', 'pagada') AND p.aprobada_en > desde_cuando)
          OR (p.estado = 'anulada' AND p.aprobada_en IS NOT NULL AND p.anulada_en > desde_cuando))
     AND EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l JOIN planilla.recibos suyo ON suyo.id = l.recibo_id
                  WHERE suyo.trabajador_id = propio.trabajador_id AND l.naturaleza = 'comision')
   GROUP BY propio.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.con_comisiones_cambiadas(uuid, timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.con_comisiones_cambiadas(uuid, timestamptz) TO arrancar_app;
