-- VAC-2a: al anular una ordinaria, el número de su complementaria vigente que completó el séptimo de un goce registrado
-- después de calcularla. La ordinaria rehecha pagaría ese séptimo entero: primero se anula la complementaria.
CREATE FUNCTION planilla.complementaria_que_completo_el_septimo(planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT min(q.numero)::integer
    FROM planilla.planillas p
    JOIN planilla.planillas q ON q.complementa_a = p.id AND q.empresa_id = p.empresa_id
     AND q.estado IN ('aprobada', 'pagada')
    JOIN planilla.recibos rc ON rc.planilla_id = q.id AND rc.vigente
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    JOIN planilla.conceptos c ON c.id = l.concepto_id AND c.clave_de_sistema = 'septimo_dia'
    JOIN planilla.novedades n ON n.trabajador_id = rc.trabajador_id AND n.empresa_id = p.empresa_id
     AND n.motivo_de_ausencia = 'vacaciones' AND n.creado_en > p.calculada_en AND n.creado_en < q.calculada_en
     AND n.fecha <= l.semana_desde + 6 AND n.fecha + (n.cantidad::integer - 1) >= l.semana_desde
   WHERE p.id = complementaria_que_completo_el_septimo.planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo = 'ordinaria';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) TO arrancar_app;
