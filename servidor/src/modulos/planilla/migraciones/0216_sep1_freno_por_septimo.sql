-- SEP-1: la regla del freno al anular una ordinaria (0209 y 0215) queda en una sola: si una complementaria suya vigente
-- pagó séptimo, por la causa que sea (goce, falta corregida, día anotado tarde, cambio de la configuración), se anula
-- antes. La ordinaria rehecha calcula la semana entera y no resta lo que pagó su complementaria.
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
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id AND l.monto > 0
    JOIN planilla.conceptos c ON c.id = l.concepto_id AND c.clave_de_sistema = 'septimo_dia'
   WHERE p.id = complementaria_que_completo_el_septimo.planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo = 'ordinaria';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.complementaria_que_completo_el_septimo(uuid) TO arrancar_app;
