-- PL-CR (§22.12): la escala del art. 67 se calcula con la antigüedad al día en que EMPIEZA la suspensión; una planilla
-- que continúa una suspensión necesita saber cuándo empezó (la primera novedad ya pagada de la cadena).
CREATE FUNCTION planilla.inicio_de_suspension_cubierta(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, inicio date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, min(n.fecha)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
    JOIN planilla.novedades n ON n.id = l.novedad_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND rc.periodo_hasta BETWEEN desde AND hasta
     AND c.clave_de_sistema = 'pago_por_suspension_sin_igss'
   GROUP BY rc.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.inicio_de_suspension_cubierta(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.inicio_de_suspension_cubierta(uuid, uuid[], date, date) TO arrancar_app;
