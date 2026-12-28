-- VAC-2c: el resto del séptimo no se pierde si la planilla de vacaciones se calcula antes de aprobar la ordinaria. Al
-- aprobar pide recalcular: (1) lo que ya pedía; (2) una ordinaria o complementaria de alguien a jornal o destajo, con un
-- goce, que no sea «con su sueldo», registrado después de calcularla en una semana que termina en su período; (3) una de
-- vacaciones cuya ordinaria, calculada antes del goce, se aprobó después de calcularla (aprobadas antes de este control).
-- La semana empieza el día de la semana del ancla del grupo y termina seis días después.
CREATE OR REPLACE FUNCTION planilla.septimo_cambiado_desde_el_calculo(planilla uuid)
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
                WHERE lp.recibo_id = rc.id AND lp.concepto_id = lo.concepto_id AND lp.semana_desde = lo.semana_desde))))
  OR EXISTS (
    SELECT 1
      FROM planilla.planillas p
      JOIN planilla.grupos_de_pago g ON g.id = p.grupo_de_pago_id
      JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.motivo_de_ausencia = 'vacaciones'
       AND n.estado = 'vigente' AND n.pago_de_vacaciones IS DISTINCT FROM 'con_su_sueldo' AND n.creado_en > p.calculada_en
      JOIN planilla.relaciones_laborales r ON r.trabajador_id = n.trabajador_id
      JOIN planilla.condiciones c ON c.relacion_id = r.id AND c.grupo_de_pago_id = p.grupo_de_pago_id
       AND c.tipo_de_pago <> 'sueldo' AND c.vigente_desde <= p.hasta
       AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= p.desde)
     CROSS JOIN LATERAL generate_series(0, n.cantidad::integer - 1) AS goce(dia)
     WHERE p.id = septimo_cambiado_desde_el_calculo.planilla
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo IN ('ordinaria', 'complementaria')
       AND (p.tipo = 'ordinaria' OR EXISTS (SELECT 1 FROM planilla.recibos rc
             WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente))
       AND n.fecha + goce.dia + (6 - ((n.fecha + goce.dia - g.fecha_ancla) % 7 + 7) % 7) BETWEEN p.desde AND p.hasta)
  OR EXISTS (
    SELECT 1
      FROM planilla.planillas p
      JOIN planilla.recibos rc ON rc.planilla_id = p.id AND rc.vigente
      JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.trabajador_id = rc.trabajador_id
       AND n.fecha = rc.periodo_desde AND n.motivo_de_ausencia = 'vacaciones' AND n.estado = 'vigente'
       AND n.pago_de_vacaciones IS DISTINCT FROM 'con_su_sueldo'
      JOIN planilla.planillas q ON q.empresa_id = p.empresa_id AND q.tipo = 'ordinaria'
       AND q.estado IN ('aprobada', 'pagada') AND q.calculada_en < n.creado_en AND q.aprobada_en > p.calculada_en
      JOIN planilla.grupos_de_pago g ON g.id = q.grupo_de_pago_id
      JOIN planilla.relaciones_laborales r ON r.trabajador_id = n.trabajador_id
      JOIN planilla.condiciones c ON c.relacion_id = r.id AND c.grupo_de_pago_id = q.grupo_de_pago_id
       AND c.tipo_de_pago <> 'sueldo' AND c.vigente_desde <= q.hasta
       AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= q.desde)
     CROSS JOIN LATERAL generate_series(0, n.cantidad::integer - 1) AS goce(dia)
     WHERE p.id = septimo_cambiado_desde_el_calculo.planilla
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo = 'vacaciones'
       AND n.fecha + goce.dia + (6 - ((n.fecha + goce.dia - g.fecha_ancla) % 7 + 7) % 7) BETWEEN q.desde AND q.hasta);
$$;
