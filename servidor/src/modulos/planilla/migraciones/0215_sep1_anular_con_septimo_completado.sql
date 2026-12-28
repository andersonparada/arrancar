-- SEP-1: el freno al anular una ordinaria (0209) cubre también a su complementaria vigente que completó el séptimo de una
-- semana tocada por una falta sin justificar anulada o justificada después de calcularla: la rehecha ya no ve la falta,
-- pagaría ese séptimo entero y no resta el de la complementaria. El rango de la falta por cantidad es el holgado de 0214.
-- `security definer`: la empresa sale de `app.empresa_id`; sin `execute` para `public`.
CREATE OR REPLACE FUNCTION planilla.complementaria_que_completo_el_septimo(planilla uuid)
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
     AND n.fecha <= l.semana_desde + 6
   WHERE p.id = complementaria_que_completo_el_septimo.planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo = 'ordinaria'
     AND (
       (n.motivo_de_ausencia = 'vacaciones' AND n.creado_en > p.calculada_en AND n.creado_en < q.calculada_en
         AND n.fecha + (n.cantidad::integer - 1) >= l.semana_desde)
       OR (n.motivo_de_ausencia = 'injustificada' AND n.creado_en < p.calculada_en
         AND n.fecha + CASE WHEN n.cantidad > 1 THEN ceil(n.cantidad)::integer * 2 ELSE 0 END >= l.semana_desde
         AND ((n.estado = 'anulada' AND n.actualizado_en > p.calculada_en AND n.actualizado_en < q.calculada_en)
           OR (n.estado = 'vigente' AND EXISTS (
                 SELECT 1 FROM planilla.novedades j
                  WHERE j.empresa_id = n.empresa_id AND j.trabajador_id = n.trabajador_id AND j.estado = 'vigente'
                    AND j.clase = 'ausencia' AND j.motivo_de_ausencia <> 'injustificada'
                    AND j.creado_en > p.calculada_en AND j.creado_en < q.calculada_en
                    AND j.fecha <= n.fecha + CASE WHEN n.cantidad > 1 THEN ceil(n.cantidad)::integer * 2 ELSE 0 END
                    AND j.fecha + CASE WHEN j.cantidad > 1 THEN ceil(j.cantidad)::integer * 2 ELSE 0 END >= n.fecha))))
     );
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) TO arrancar_app;
