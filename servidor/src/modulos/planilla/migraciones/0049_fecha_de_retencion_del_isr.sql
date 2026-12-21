-- PL-12 (respuesta del representante, 2026-12-15 y 2026-12-16): una sola regla para la fecha en que cuenta el ISR retenido de un recibo, que
-- usan `isr_retenido_del_mes` (PL-10, toda la empresa) y el reporte «ISR retenido por mes» (PL-12, lo que ve el usuario).
-- Con `por = 'pago'`: la fecha del pago vigente del recibo (nula si no tiene, y entonces todavía no cuenta); los recibos
-- `sin_pago` cuentan por la mayor entre `planillas.fecha_de_pago` y la fecha de `aprobada_en` (hora de Guatemala) (§32.3).
-- Con `devengo`: la fecha de devengo de la planilla. Es pura (sin tablas): no necesita `security definer`.
CREATE FUNCTION planilla.fecha_de_retencion_del_isr(
  por text,
  estado_de_pago text,
  fecha_de_devengo date,
  fecha_de_pago date,
  aprobada_en timestamptz,
  fecha_del_pago date
)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
           WHEN por <> 'pago' THEN fecha_de_devengo
           WHEN estado_de_pago = 'sin_pago'
             THEN greatest(fecha_de_pago, (aprobada_en AT TIME ZONE 'America/Guatemala')::date)
           ELSE fecha_del_pago
         END;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.fecha_de_retencion_del_isr(text, text, date, date, timestamptz, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.fecha_de_retencion_del_isr(text, text, date, date, timestamptz, date) TO arrancar_app;--> statement-breakpoint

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
             planilla.fecha_de_retencion_del_isr(
               por, r.estado_de_pago, p.fecha_de_devengo, p.fecha_de_pago, p.aprobada_en, g.fecha
             ) AS fecha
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
$$;
