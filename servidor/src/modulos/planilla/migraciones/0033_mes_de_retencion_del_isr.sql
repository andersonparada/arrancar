-- PL-10 (revisión): el mes al que pertenece el ISR retenido pasa a ser una opción de la empresa
-- (`planilla.isr.mes_de_retencion`: `devengo` o `pago`), pendiente de confirmar con el contador. Reemplaza la función de
-- 0028, que solo contaba por la fecha de devengo. Mismas reglas de toda función `security definer` de Planilla: la
-- empresa sale de `app.empresa_id`, `search_path` fijo, sin `execute` para `public`, solo un total.
DROP FUNCTION planilla.isr_retenido_del_mes(date);--> statement-breakpoint

CREATE FUNCTION planilla.isr_retenido_del_mes(mes_retenido date, por text)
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
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.naturaleza = 'isr'
     AND r.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND CASE WHEN por = 'pago' THEN p.fecha_de_pago ELSE p.fecha_de_devengo END >= mes_retenido
     AND CASE WHEN por = 'pago' THEN p.fecha_de_pago ELSE p.fecha_de_devengo END < (mes_retenido + interval '1 month');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.isr_retenido_del_mes(date, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.isr_retenido_del_mes(date, text) TO arrancar_app;
