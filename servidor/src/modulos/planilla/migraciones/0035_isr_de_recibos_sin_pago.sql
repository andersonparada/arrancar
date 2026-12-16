-- PL-10 (respuesta del representante, 2026-12-15): con el criterio `pago`, un recibo con neto 0 (`estado_de_pago = 'sin_pago'`,
-- p. ej. el saldo de un anticipo descontado hasta el neto) nunca tiene pago vigente, pero ya está liquidado por compensación y
-- su ISR existe. Cuenta por la mayor entre `planillas.fecha_de_pago` y la fecha de `aprobada_en` (hora de Guatemala). Con
-- `devengo` no cambia nada. Los recibos `sin_pago` ya no cuentan como «sin pagar» en `recibos_con_isr_sin_pagar`.
CREATE OR REPLACE FUNCTION planilla.isr_retenido_del_mes(mes_retenido date, por text)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT coalesce(sum(f.monto), 0)
    FROM (
      SELECT l.monto,
             CASE
               WHEN por <> 'pago' THEN p.fecha_de_devengo
               WHEN r.estado_de_pago = 'sin_pago'
                 THEN greatest(p.fecha_de_pago, (p.aprobada_en AT TIME ZONE 'America/Guatemala')::date)
               ELSE g.fecha
             END AS fecha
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
    ) f
   WHERE f.fecha >= mes_retenido
     AND f.fecha < (mes_retenido + interval '1 month');
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.recibos_con_isr_sin_pagar(hasta_el_mes date)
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
     AND r.estado_de_pago <> 'sin_pago'
     AND p.estado IN ('aprobada', 'pagada')
     AND p.fecha_de_devengo < (hasta_el_mes + interval '1 month')
     AND NOT EXISTS (
       SELECT 1
         FROM planilla.pagos_de_recibos pr
         JOIN planilla.pagos g ON g.id = pr.pago_id AND g.empresa_id = pr.empresa_id AND g.estado = 'vigente'
        WHERE pr.recibo_id = r.id AND pr.empresa_id = r.empresa_id AND pr.vigente
     );
$$;
