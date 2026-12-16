-- PL-10 (respuesta del representante, 2026-12-15): con el criterio `pago`, el ISR retenido de un mes es el de los recibos
-- cuyo pago vigente (`pagos_de_recibos` con su `pagos.fecha`) cae en ese mes, no el de la fecha prevista de la planilla
-- (`planillas.fecha_de_pago`). Un recibo sin pago vigente todavía no cuenta como retenido; si se anula su pago, su ISR sale
-- de ese mes. Con `devengo` no cambia nada. Mismas reglas de toda función `security definer` de Planilla: la empresa sale
-- de `app.empresa_id`, `search_path` fijo, sin `execute` para `public`, solo un total o un conteo.
CREATE OR REPLACE FUNCTION planilla.isr_retenido_del_mes(mes_retenido date, por text)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT coalesce(sum(l.monto), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos r ON r.id = l.recibo_id AND r.empresa_id = l.empresa_id
    JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
    LEFT JOIN planilla.pagos_de_recibos pr
           ON pr.recibo_id = r.id AND pr.empresa_id = r.empresa_id AND pr.vigente
    LEFT JOIN planilla.pagos g ON g.id = pr.pago_id AND g.empresa_id = pr.empresa_id AND g.estado = 'vigente'
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.naturaleza = 'isr'
     AND r.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND CASE WHEN por = 'pago' THEN g.fecha ELSE p.fecha_de_devengo END >= mes_retenido
     AND CASE WHEN por = 'pago' THEN g.fecha ELSE p.fecha_de_devengo END < (mes_retenido + interval '1 month');
$$;--> statement-breakpoint

-- Cuántos recibos aprobados con ISR, devengados hasta ese mes, todavía no tienen un pago vigente: con el criterio `pago`
-- su ISR se verá en el mes en que se paguen. Solo un conteo.
CREATE FUNCTION planilla.recibos_con_isr_sin_pagar(hasta_el_mes date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(DISTINCT r.id)::integer
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos r ON r.id = l.recibo_id AND r.empresa_id = l.empresa_id
    JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.naturaleza = 'isr'
     AND l.monto > 0
     AND r.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND p.fecha_de_devengo < (hasta_el_mes + interval '1 month')
     AND NOT EXISTS (
       SELECT 1
         FROM planilla.pagos_de_recibos pr
         JOIN planilla.pagos g ON g.id = pr.pago_id AND g.empresa_id = pr.empresa_id AND g.estado = 'vigente'
        WHERE pr.recibo_id = r.id AND pr.empresa_id = r.empresa_id AND pr.vigente
     );
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.recibos_con_isr_sin_pagar(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.recibos_con_isr_sin_pagar(date) TO arrancar_app;
