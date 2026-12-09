-- PL-6 (docs/modulos/diseno-planilla.md §10.1): calcular exige ver a TODAS las personas del período, y los topes del mes y el
-- control de días sin DPI deben sumar todas las planillas de la persona, vea o no el usuario su grupo o su localidad. Estas
-- funciones corren sin limitar por alcance de localidad y grupo (la empresa sale de `app.empresa_id`, nunca de un parámetro) y
-- devuelven solo números por persona o concepto: ni localidad, ni grupo, ni recibo.
CREATE FUNCTION planilla.personas_del_periodo(grupo uuid, desde date, hasta date, planilla uuid, complementaria boolean)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(DISTINCT r.trabajador_id)::integer
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.grupo_de_pago_id = grupo
     AND c.vigente_desde <= hasta
     AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= desde)
     AND r.fecha_de_inicio <= hasta
     AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= desde)
     AND greatest(c.vigente_desde, r.fecha_de_inicio, desde)
         <= least(coalesce(c.vigente_hasta, date '9999-12-31'), coalesce(r.fecha_de_fin, date '9999-12-31'), hasta)
     AND (NOT complementaria OR EXISTS (
           SELECT 1 FROM planilla.novedades n
            WHERE n.trabajador_id = r.trabajador_id
              AND n.empresa_id = c.empresa_id
              AND n.estado = 'vigente'
              AND n.grupo_de_pago_id = grupo
              AND n.fecha BETWEEN desde AND hasta
              AND (n.planilla_id IS NULL OR n.planilla_id = planilla)));
$$;--> statement-breakpoint
CREATE FUNCTION planilla.aplicado_en_el_mes(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, concepto_id uuid, monto numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, l.concepto_id, sum(l.monto)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND rc.periodo_hasta BETWEEN desde AND hasta
   GROUP BY rc.trabajador_id, l.concepto_id;
$$;--> statement-breakpoint
CREATE FUNCTION planilla.dias_sin_documento_del_anio(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, dias numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, sum(rc.dias_pagados)
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND rc.sin_documento
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.periodo_hasta BETWEEN desde AND hasta
   GROUP BY rc.trabajador_id;
$$;--> statement-breakpoint
CREATE FUNCTION planilla.dias_cubiertos_de_suspension(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, dias numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND rc.periodo_hasta BETWEEN desde AND hasta
     AND c.clave_de_sistema = 'pago_por_suspension_sin_igss'
   GROUP BY rc.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.personas_del_periodo(uuid, date, date, uuid, boolean) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.aplicado_en_el_mes(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.dias_sin_documento_del_anio(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.dias_cubiertos_de_suspension(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_del_periodo(uuid, date, date, uuid, boolean) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.aplicado_en_el_mes(uuid, uuid[], date, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.dias_sin_documento_del_anio(uuid, uuid[], date, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.dias_cubiertos_de_suspension(uuid, uuid[], date, date) TO arrancar_app;
