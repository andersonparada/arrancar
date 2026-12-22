-- PL-8f, undécima revisión (docs/modulos/diseno-planilla.md): lo que un finiquito retuvo de un embargo suma a la cuota del
-- mes solo si su medida es `lo_que_falta_del_mes`; con las demás, la ordinaria del mismo mes retiene su cuota completa. El
-- saldo y lo tomado por otros finiquitos cuentan siempre todo. Corre como el dueño de la base; misma firma.
CREATE OR REPLACE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, tomado numeric, en_el_mes numeric, en_finiquitos numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT l.descuento_programado_id,
         coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0),
         coalesce(sum(l.monto), 0),
         coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta BETWEEN desde AND hasta
           AND (p.tipo <> 'finiquito' OR d.en_la_liquidacion IS NULL OR d.en_la_liquidacion = 'lo_que_falta_del_mes')), 0),
         coalesce(sum(l.monto) FILTER (WHERE p.tipo = 'finiquito'), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id AND d.empresa_id = l.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('calculada', 'aprobada', 'pagada')
   GROUP BY l.descuento_programado_id;
$$;
