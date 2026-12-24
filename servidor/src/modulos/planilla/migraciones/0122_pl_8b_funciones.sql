-- PL-8b (docs/modulos/diseno-planilla.md, novena y décima revisión de PL-8f). Corre como el dueño de la base.

-- Lo que de una orden cambia cuánto se retiene de una liquidación (los mismos campos que avisan al corregirla). La
-- fecha de inicio solo cuenta como fecha de la orden cuando no hay notificación; si entra o no se revisa aparte.
CREATE FUNCTION planilla.huella_del_embargo(d planilla.descuentos_programados)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT md5(jsonb_build_array(
    d.forma, d.cuota, d.porcentaje, d.monto_total, coalesce(d.fecha_de_notificacion, d.fecha_de_inicio),
    d.en_la_liquidacion, d.monto_en_la_liquidacion, d.alcanza_aguinaldo_y_bono14, d.incluye_bonificacion,
    d.alcanza_indemnizacion, d.alimentos_atrasados_desde)::text);
$$;--> statement-breakpoint

-- Al calcular un finiquito: la huella de cada embargo que entra, con el mismo corte del cálculo.
CREATE FUNCTION planilla.anotar_embargos_considerados(planilla uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  UPDATE planilla.planillas p
     SET embargos_considerados = (
       SELECT coalesce(jsonb_object_agg(d.id, planilla.huella_del_embargo(d)), '{}'::jsonb)
         FROM planilla.recibos rc
         JOIN planilla.descuentos_programados d ON d.trabajador_id = rc.trabajador_id AND d.empresa_id = p.empresa_id
        WHERE rc.planilla_id = p.id AND rc.vigente
          AND d.estado = 'vigente' AND d.clase IN ('embargo_alimentos', 'embargo_comun')
          AND planilla.entra_al_finiquito(
                d.id, rc.periodo_hasta, greatest(rc.periodo_hasta, (now() AT TIME ZONE 'America/Guatemala')::date)))
   WHERE p.id = planilla
     AND p.tipo = 'finiquito'
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;--> statement-breakpoint

-- Los recibos de finiquito que no se deben pagar, con los datos de hoy: (a) hay un embargo vigente que entra, que no
-- es `no_alcanza`, y que no se consideró o cambió; (b) una línea retiene por una orden que cambió, dejó de entrar o se cerró
-- por algo distinto de una planilla.
CREATE FUNCTION planilla.recibos_con_embargo_sin_considerar(ids uuid[])
RETURNS TABLE (recibo_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.id
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.tipo = 'finiquito'
   CROSS JOIN LATERAL (SELECT greatest(rc.periodo_hasta, (now() AT TIME ZONE 'America/Guatemala')::date) AS corte) hoy
   WHERE rc.id = ANY (ids)
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND (EXISTS (
            SELECT 1 FROM planilla.descuentos_programados d
             WHERE d.empresa_id = rc.empresa_id AND d.trabajador_id = rc.trabajador_id
               AND d.estado = 'vigente' AND d.clase IN ('embargo_alimentos', 'embargo_comun')
               AND d.en_la_liquidacion IS DISTINCT FROM 'no_alcanza'
               AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, hoy.corte)
               AND p.embargos_considerados ->> d.id::text IS DISTINCT FROM planilla.huella_del_embargo(d))
       OR EXISTS (
            SELECT 1 FROM planilla.lineas_de_recibo l
              JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id
             WHERE l.recibo_id = rc.id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
               AND CASE
                     WHEN d.estado = 'vigente' THEN
                       p.embargos_considerados ->> d.id::text IS DISTINCT FROM planilla.huella_del_embargo(d)
                       OR NOT planilla.entra_al_finiquito(d.id, rc.periodo_hasta, hoy.corte)
                     ELSE d.causa_del_cierre IS DISTINCT FROM 'planilla' END));
$$;--> statement-breakpoint

-- Los finiquitos calculados antes: se da por considerado lo que tiene línea y lo que no cambió desde el cálculo. Lo demás
-- obliga a anular y recalcular. La protección de la planilla cerrada se quita solo para este relleno.
ALTER TABLE planilla.planillas DISABLE TRIGGER proteger_planilla;--> statement-breakpoint
UPDATE planilla.planillas p
   SET embargos_considerados = (
     SELECT coalesce(jsonb_object_agg(d.id, planilla.huella_del_embargo(d)), '{}'::jsonb)
       FROM planilla.recibos rc
       JOIN planilla.descuentos_programados d ON d.trabajador_id = rc.trabajador_id AND d.empresa_id = p.empresa_id
      WHERE rc.planilla_id = p.id AND rc.vigente AND d.clase IN ('embargo_alimentos', 'embargo_comun')
        AND (EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                      WHERE l.recibo_id = rc.id AND l.descuento_programado_id = d.id)
          OR (d.estado = 'vigente' AND d.actualizado_en <= p.calculada_en
              AND d.fecha_de_inicio <= greatest(rc.periodo_hasta, (p.calculada_en AT TIME ZONE 'America/Guatemala')::date))))
 WHERE p.tipo = 'finiquito' AND p.estado IN ('calculada', 'aprobada', 'pagada');--> statement-breakpoint
ALTER TABLE planilla.planillas ENABLE TRIGGER proteger_planilla;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.huella_del_embargo(planilla.descuentos_programados) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.anotar_embargos_considerados(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.anotar_embargos_considerados(uuid) TO arrancar_app;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.recibos_con_embargo_sin_considerar(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.recibos_con_embargo_sin_considerar(uuid[]) TO arrancar_app;
