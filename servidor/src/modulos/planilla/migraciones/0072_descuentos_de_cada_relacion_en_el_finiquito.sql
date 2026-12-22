-- PL-8f, octava revisión (docs/modulos/diseno-planilla.md): varias relaciones de la misma persona en un finiquito y qué
-- descuentos entran en cada una. Corre como el dueño de la base.

-- A. Qué descuento entra al finiquito de una relación que termina en `fin`, calculado el día `corte`. La usan el lector del
--    cálculo, el recálculo al ajustar y el candado de aprobación. Un embargo entra si se notificó hasta el corte. Un anticipo
--    o una deuda con el patrono, si la deuda nació en esa relación o antes: empieza a cobrarse, se pagó o se firmó hasta el
--    fin, o no hay una relación posterior que ya existiera cuando empieza a cobrarse. Lo demás, si empezó hasta el fin.
CREATE FUNCTION planilla.entra_al_finiquito(descuento uuid, fin date, corte date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN d.clase IN ('embargo_alimentos', 'embargo_comun') THEN d.fecha_de_inicio <= corte
      WHEN d.clase IN ('anticipo', 'deuda_con_el_patrono') THEN
        d.fecha_de_inicio <= fin
        OR coalesce(coalesce(d.fecha_de_pago, d.constancia_fecha) <= fin, false)
        OR NOT EXISTS (
          SELECT 1 FROM planilla.relaciones_laborales r
           WHERE r.empresa_id = d.empresa_id
             AND r.trabajador_id = d.trabajador_id
             AND r.fecha_de_inicio > fin
             AND r.fecha_de_inicio <= d.fecha_de_inicio)
      ELSE d.fecha_de_inicio <= fin END
      FROM planilla.descuentos_programados d
     WHERE d.id = descuento
       AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid), false);
$$;--> statement-breakpoint

-- B. El candado: un descuento que cambió después de calcular bloquea si ya tiene línea en la planilla o si entra en alguno
--    de sus recibos. En el finiquito, cada recibo con su fecha de fin y el corte al día de aprobar.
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
     AND (EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                    JOIN planilla.recibos rc ON rc.id = l.recibo_id
                   WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente)
       OR (d.estado = 'vigente'
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                AND CASE
                      WHEN p.tipo = 'finiquito' THEN planilla.entra_al_finiquito(
                        d.id, rc.periodo_hasta, greatest(p.hasta, (now() AT TIME ZONE 'America/Guatemala')::date))
                      ELSE d.fecha_de_inicio <= p.hasta END)));
$$;--> statement-breakpoint

-- C. `terminar` los embargos: no si la persona tiene otra relación vigente u otra terminada sin finiquito aprobado.
CREATE OR REPLACE FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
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
          AND (r.fecha_de_fin IS NULL
            OR r.fecha_de_fin > rc.periodo_hasta
            OR NOT EXISTS (
              SELECT 1 FROM planilla.recibos otro
                JOIN planilla.planillas f ON f.id = otro.planilla_id
               WHERE otro.relacion_id = r.id
                 AND otro.vigente
                 AND f.tipo = 'finiquito'
                 AND f.estado IN ('aprobada', 'pagada'))))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

-- D. Lo tomado por otros finiquitos vigentes: el monto que una orden manda retener de la liquidación es uno por persona.
DROP FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date);--> statement-breakpoint
CREATE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, tomado numeric, en_el_mes numeric, en_finiquitos numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT l.descuento_programado_id,
         coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0),
         coalesce(sum(l.monto), 0),
         coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta BETWEEN desde AND hasta), 0),
         coalesce(sum(l.monto) FILTER (WHERE p.tipo = 'finiquito'), 0)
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

-- E. Los descuentos cuyas líneas de esta planilla, sumadas, pasan de su saldo (nunca se retiene más de lo que se debe,
--    CT arts. 99 y 100): monto total menos lo aprobado en otras planillas y lo abonado, más lo reintegrado.
CREATE FUNCTION planilla.descuentos_sobre_el_saldo(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.descuentos_programados d
    JOIN (SELECT l.descuento_programado_id AS id, sum(l.monto) AS aqui
            FROM planilla.lineas_de_recibo l
            JOIN planilla.recibos rc ON rc.id = l.recibo_id
           WHERE rc.planilla_id = planilla AND rc.vigente AND l.descuento_programado_id IS NOT NULL
           GROUP BY l.descuento_programado_id) propias ON propias.id = d.id
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.monto_total IS NOT NULL
     AND propias.aqui > 0
     AND propias.aqui > d.monto_total
       - coalesce((SELECT sum(l.monto)
                     FROM planilla.lineas_de_recibo l
                     JOIN planilla.recibos rc ON rc.id = l.recibo_id
                     JOIN planilla.planillas p ON p.id = rc.planilla_id
                    WHERE l.descuento_programado_id = d.id AND rc.planilla_id <> planilla AND rc.vigente
                      AND p.estado IN ('aprobada', 'pagada')), 0)
       - coalesce((SELECT sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END)
                     FROM planilla.abonos_y_reintegros a
                    WHERE a.descuento_id = d.id AND a.estado = 'vigente'), 0);
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.entra_al_finiquito(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.entra_al_finiquito(uuid, date, date) TO arrancar_app;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) TO arrancar_app;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_sobre_el_saldo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_sobre_el_saldo(uuid) TO arrancar_app;
