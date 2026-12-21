-- PL-8f, segunda revisión (2026-12-21). Dos arreglos a las funciones de la 0044, 0045, 0046 y 0051:
--
-- A. El candado de aprobación mide los descuentos con el mismo corte que el cálculo. En un finiquito, el cálculo toma los
--    embargos notificados hasta el día en que se calcula (aunque pasen de la fecha de fin), así que el candado cuenta los
--    cambios de los descuentos que empezaron hasta ese día; en lo demás, hasta el fin de la planilla, como antes.
--    Registrar, corregir o anular un embargo después de calcular bloquea la aprobación hasta recalcular.
--
-- B. Las funciones que terminan o reabren descuentos devuelven también cómo estaban antes del cambio (`anterior`): quien
--    aprueba puede no ver la localidad o el grupo del descuento y la auditoría no debe depender de su seguridad por fila.

-- Los datos con que queda en la auditoría un descuento, con los mismos nombres que el DTO. Solo la usan las funciones de abajo.
CREATE FUNCTION planilla.foto_de_descuento(d planilla.descuentos_programados)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, planilla
AS $$
  SELECT jsonb_build_object(
    'id', d.id,
    'trabajadorId', d.trabajador_id,
    'conceptoId', d.concepto_id,
    'clase', d.clase,
    'forma', d.forma,
    'cuota', d.cuota::text,
    'porcentaje', d.porcentaje::text,
    'montoTotal', d.monto_total::text,
    'fechaDeInicio', d.fecha_de_inicio,
    'fechaDeNotificacion', d.fecha_de_notificacion,
    'juzgado', d.juzgado,
    'expediente', d.expediente,
    'estado', d.estado);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.foto_de_descuento(planilla.descuentos_programados) FROM PUBLIC;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     AND d.actualizado_en > p.calculada_en
     AND d.fecha_de_inicio <= CASE
           WHEN p.tipo = 'finiquito' THEN greatest(p.hasta, (p.calculada_en AT TIME ZONE 'America/Guatemala')::date)
           ELSE p.hasta END
     AND EXISTS (SELECT 1 FROM planilla.recibos rc
                  WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente)
     AND (d.estado = 'vigente'
          OR EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                       JOIN planilla.recibos rc ON rc.id = l.recibo_id
                      WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente));
$$;--> statement-breakpoint

DROP FUNCTION planilla.terminar_descuentos_cubiertos(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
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
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

DROP FUNCTION planilla.reabrir_descuentos_cubiertos(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.cubierto_en_planilla_id = planilla
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

DROP FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, actualizado_en = now()
    FROM planilla.descuentos_programados previo, planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.id = planilla
     AND p.empresa_id = d.empresa_id
     AND p.tipo = 'finiquito'
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.vigente
     AND rc.trabajador_id = d.trabajador_id
     AND d.clase IN ('embargo_alimentos', 'embargo_comun')
     AND d.estado = 'vigente'
     AND NOT EXISTS (
       SELECT 1 FROM planilla.relaciones_laborales r
        WHERE r.empresa_id = d.empresa_id
          AND r.trabajador_id = d.trabajador_id
          AND r.id <> rc.relacion_id
          AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin > rc.periodo_hasta))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) TO arrancar_app;
