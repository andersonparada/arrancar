-- PL-8 (docs/modulos/diseno-planilla.md §31.2): un descuento no se descuenta dos veces. El saldo resta también lo que ya
-- tomaron las otras planillas calculadas y todavía sin aprobar (si no, dos planillas calculadas con el mismo descuento
-- cobrarían el saldo dos veces), y las funciones que cambian un descuento sin pasar por Drizzle ponen `actualizado_en`, para
-- que `descuentos_cambiados_tras_calcular` los vea. Corre como el dueño de la base.

-- Lo descontado por las otras planillas vigentes: lo aprobado (lo que se muestra), lo tomado (aprobadas, pagadas y calculadas:
-- el saldo del motor) y lo del mes (el tope de `monto_mensual`).
DROP FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date);--> statement-breakpoint
CREATE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, tomado numeric, en_el_mes numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT l.descuento_programado_id,
         coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0),
         coalesce(sum(l.monto), 0),
         coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta BETWEEN desde AND hasta), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('calculada', 'aprobada', 'pagada')
     AND l.descuento_programado_id IS NOT NULL
   GROUP BY l.descuento_programado_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) TO arrancar_app;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'vigente'
     AND d.monto_total IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla AND rc.vigente)
     AND d.monto_total <= (
       SELECT coalesce(sum(l.monto), 0)
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
  RETURNING d.id;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.cubierto_en_planilla_id = planilla
  RETURNING d.id;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.ubicar_descuentos_de(trabajador uuid, localidad uuid, grupo uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET localidad_id = localidad, grupo_de_pago_id = grupo, actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.trabajador_id = trabajador
     AND (d.localidad_id <> localidad OR d.grupo_de_pago_id <> grupo);
$$;
