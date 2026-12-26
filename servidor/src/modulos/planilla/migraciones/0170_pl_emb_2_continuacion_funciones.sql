-- PL-EMB-2: la orden que continúa a otra (reducción, aclaración o reemplazo del mismo embargo) conserva la fecha de
-- recepción de la primera y cuenta lo que las anteriores de la cadena ya retuvieron.

-- Las órdenes de la misma cadena registradas antes que esta. Sin `security definer`: la usan funciones que ya lo son.
CREATE FUNCTION planilla.antecesoras(la_orden uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT x.id
    FROM planilla.ordenes_de_embargo o
    JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
    JOIN planilla.descuentos_programados x ON x.empresa_id = d.empresa_id AND x.id <> d.id
     AND (x.id = o.orden_original_id OR EXISTS (
       SELECT 1 FROM planilla.ordenes_de_embargo xo
        WHERE xo.descuento_id = x.id AND xo.orden_original_id = o.orden_original_id))
     AND (x.creado_en, x.id) < (d.creado_en, d.id)
   WHERE o.descuento_id = la_orden AND o.orden_original_id IS NOT NULL
     AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.antecesoras(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Lo que cada línea aporta a lo retenido por un descuento.
CREATE FUNCTION planilla.aportes_de_los_descuentos()
RETURNS TABLE (descuento_id uuid, recibo_id uuid, monto numeric) LANGUAGE sql STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT l.descuento_programado_id, l.recibo_id, l.monto FROM planilla.lineas_de_recibo l
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.descuento_programado_id IS NOT NULL;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.aportes_de_los_descuentos() FROM PUBLIC;
--> statement-breakpoint
-- Lo devuelto al trabajador, menos lo abonado, de las anteriores de la cadena (con fecha dentro del rango).
CREATE FUNCTION planilla.devuelto_por_las_antecesoras(la_orden uuid, desde date, hasta date)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(CASE a.tipo WHEN 'reintegro' THEN a.monto ELSE -a.monto END), 0)::numeric(14, 2)
    FROM planilla.abonos_y_reintegros a
   WHERE a.descuento_id IN (SELECT planilla.antecesoras(la_orden))
     AND (a.estado = 'vigente' OR (a.tipo = 'reintegro' AND a.estado = 'por_pagar'))
     AND coalesce(a.fecha_de_pago, a.fecha) BETWEEN desde AND hasta;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.devuelto_por_las_antecesoras(uuid, date, date) FROM PUBLIC;
--> statement-breakpoint
-- Lo que las anteriores de la cadena retuvieron en planillas aprobadas, menos lo devuelto. Nulo si no hay cadena: cero.
CREATE FUNCTION planilla.retenido_antes_en_la_cadena(la_orden uuid, sin_planilla uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    coalesce((SELECT sum(x.monto) FROM planilla.aportes_de_los_descuentos() x
       JOIN planilla.recibos rc ON rc.id = x.recibo_id AND rc.vigente
       JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
      WHERE rc.planilla_id IS DISTINCT FROM sin_planilla
        AND x.descuento_id IN (SELECT planilla.antecesoras(la_orden))), 0)
    - planilla.devuelto_por_las_antecesoras(la_orden, date '0001-01-01', date '9999-12-31'))::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.retenido_antes_en_la_cadena(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, tomado numeric, en_el_mes numeric, en_finiquitos numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH destinos AS (
    SELECT d.id FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.trabajador_id = ANY (trabajadores)
  ), fuentes (destino, fuente) AS (
    SELECT id, id FROM destinos
    UNION ALL SELECT d.id, a FROM destinos d CROSS JOIN LATERAL planilla.antecesoras(d.id) a
  ), sumas AS (
    SELECT f.destino,
           coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0) AS aprobado,
           coalesce(sum(l.monto), 0) AS tomado,
           coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta
               BETWEEN descontado_de_los_descuentos.desde AND descontado_de_los_descuentos.hasta
             AND (p.tipo <> 'finiquito' OR d.en_la_liquidacion IS NULL OR d.en_la_liquidacion = 'lo_que_falta_del_mes')), 0)
             AS en_el_mes,
           coalesce(sum(l.monto) FILTER (WHERE p.tipo = 'finiquito'), 0) AS en_finiquitos
      FROM fuentes f
      JOIN planilla.aportes_de_los_descuentos() l ON l.descuento_id = f.fuente
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
      JOIN planilla.descuentos_programados d ON d.id = f.fuente
     WHERE rc.trabajador_id = ANY (trabajadores)
       AND rc.planilla_id <> planilla
       AND rc.vigente
       AND p.estado IN ('calculada', 'aprobada', 'pagada')
     GROUP BY f.destino
  )
  SELECT s.destino,
         greatest(s.aprobado - c.todo, 0),
         greatest(s.tomado - c.todo, 0),
         greatest(s.en_el_mes - planilla.devuelto_por_las_antecesoras(s.destino,
           descontado_de_los_descuentos.desde, descontado_de_los_descuentos.hasta), 0),
         s.en_finiquitos
    FROM sumas s
    CROSS JOIN LATERAL (
      SELECT planilla.devuelto_por_las_antecesoras(s.destino, date '0001-01-01', date '9999-12-31') AS todo) c;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.descuentos_sobre_el_saldo(planilla uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)
    FROM planilla.descuentos_programados d
    JOIN (SELECT l.descuento_id AS id, sum(l.monto) AS aqui
            FROM planilla.aportes_de_los_descuentos() l
            JOIN planilla.recibos rc ON rc.id = l.recibo_id
           WHERE rc.planilla_id = planilla AND rc.vigente
           GROUP BY l.descuento_id) propias ON propias.id = d.id
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.monto_total IS NOT NULL
     AND propias.aqui > 0
     AND propias.aqui > d.monto_total - planilla.retenido_antes_en_la_cadena(d.id, planilla)
       - coalesce((SELECT sum(l.monto)
                     FROM planilla.aportes_de_los_descuentos() l
                     JOIN planilla.recibos rc ON rc.id = l.recibo_id
                     JOIN planilla.planillas p ON p.id = rc.planilla_id
                    WHERE l.descuento_id = d.id AND rc.planilla_id <> planilla AND rc.vigente
                      AND p.estado IN ('aprobada', 'pagada')), 0)
       - coalesce((SELECT sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END)
                     FROM planilla.abonos_y_reintegros a
                    WHERE a.descuento_id = d.id AND a.estado = 'vigente'), 0);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'vigente'
     AND d.monto_total IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.aportes_de_los_descuentos() l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_id = d.id AND rc.planilla_id = planilla AND rc.vigente)
     AND d.monto_total <= planilla.retenido_antes_en_la_cadena(d.id, NULL) + (
       SELECT coalesce(sum(l.monto), 0)
         FROM planilla.aportes_de_los_descuentos() l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
       + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
            FROM planilla.abonos_y_reintegros a
           WHERE a.descuento_id = d.id AND a.estado IN ('vigente', 'por_pagar'))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, abono_que_cerro_id = NULL,
         actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'terminado'
     AND (d.causa_del_cierre = 'planilla' AND d.cubierto_en_planilla_id = planilla
       OR ((d.causa_del_cierre = 'abono'
            OR (d.causa_del_cierre = 'planilla' AND NOT planilla.cerrado_por_finiquito(d.id)
                AND d.monto_total > planilla.retenido_antes_en_la_cadena(d.id, planilla) + (
                  SELECT coalesce(sum(l.monto), 0)
                    FROM planilla.aportes_de_los_descuentos() l
                    JOIN planilla.recibos rc ON rc.id = l.recibo_id
                    JOIN planilla.planillas p ON p.id = rc.planilla_id
                   WHERE l.descuento_id = d.id AND rc.vigente AND p.id <> planilla
                     AND p.estado IN ('aprobada', 'pagada'))
                  + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
                       FROM planilla.abonos_y_reintegros a
                      WHERE a.descuento_id = d.id AND a.estado = 'vigente')))
           AND EXISTS (
             SELECT 1 FROM planilla.aportes_de_los_descuentos() l
               JOIN planilla.recibos rc ON rc.id = l.recibo_id
              WHERE l.descuento_id = d.id AND rc.planilla_id = planilla)))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;
--> statement-breakpoint
-- Una continuación siempre pide que otra persona confirme su fecha.
CREATE OR REPLACE FUNCTION planilla.necesita_alta_anterior(descuento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.ordenes_de_embargo c
     WHERE c.descuento_id = descuento AND c.orden_original_id IS NOT NULL
       AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) OR EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
      JOIN planilla.descuentos_programados o
        ON o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
       AND o.clase IN ('embargo_alimentos', 'embargo_comun')
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND planilla.es_alimentos_privilegiados(o) = planilla.es_alimentos_privilegiados(d)
       AND ((planilla.orden_que_cuenta(o.id, d.fecha_de_inicio)
             AND o.fecha_de_notificacion > d.fecha_de_notificacion)
         OR (o.estado = 'terminado' AND o.expediente = d.expediente AND EXISTS (
              SELECT 1 FROM planilla.resoluciones_de_embargos r
               WHERE r.empresa_id = d.empresa_id AND r.tipo = 'reduccion_o_aclaracion' AND r.anulada_en IS NULL
                 AND (r.descuento_id = o.id OR EXISTS (
                   SELECT 1 FROM planilla.ordenes_de_la_resolucion x
                    WHERE x.resolucion_id = r.id AND x.descuento_id = o.id))))));
$$;
--> statement-breakpoint
-- Lo que puede continuarse: la anterior de la cadena terminada con una reducción o aclaración sin anular.
CREATE FUNCTION planilla.verificar_continuacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  nueva planilla.descuentos_programados%ROWTYPE;
  primera planilla.descuentos_programados%ROWTYPE;
  anterior planilla.descuentos_programados%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.orden_original_id IS DISTINCT FROM OLD.orden_original_id THEN
      RAISE EXCEPTION 'continuacion_invalida' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.orden_original_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO nueva FROM planilla.descuentos_programados WHERE id = NEW.descuento_id;
  SELECT * INTO primera FROM planilla.descuentos_programados
   WHERE id = NEW.orden_original_id AND empresa_id = NEW.empresa_id;
  SELECT x.* INTO anterior FROM planilla.descuentos_programados x
   WHERE x.id <> nueva.id AND x.empresa_id = NEW.empresa_id
     AND (x.id = primera.id OR EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o
           WHERE o.descuento_id = x.id AND o.orden_original_id = primera.id))
   ORDER BY x.creado_en DESC, x.id DESC LIMIT 1;
  IF primera.id IS NULL OR primera.trabajador_id <> nueva.trabajador_id OR primera.clase <> nueva.clase
     OR primera.clase NOT IN ('embargo_alimentos', 'embargo_comun')
     OR EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o
          WHERE o.descuento_id = primera.id AND o.orden_original_id IS NOT NULL)
     OR nueva.fecha_de_notificacion IS DISTINCT FROM primera.fecha_de_notificacion
     OR anterior.estado IS DISTINCT FROM 'terminado'
     OR NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
          WHERE r.id = anterior.resolucion_de_cierre_id AND r.tipo = 'reduccion_o_aclaracion' AND r.anulada_en IS NULL)
  THEN
    RAISE EXCEPTION 'continuacion_invalida' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_continuacion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER ordenes_de_embargo_continuacion BEFORE INSERT OR UPDATE ON planilla.ordenes_de_embargo
  FOR EACH ROW EXECUTE FUNCTION planilla.verificar_continuacion();
--> statement-breakpoint
-- La recepción de una orden encadenada no se corrige: quedaría distinta en la cadena.
CREATE FUNCTION planilla.proteger_recepcion_de_la_cadena()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.fecha_de_notificacion IS DISTINCT FROM OLD.fecha_de_notificacion AND EXISTS (
       SELECT 1 FROM planilla.ordenes_de_embargo o
        WHERE o.orden_original_id IS NOT NULL AND (o.descuento_id = OLD.id OR o.orden_original_id = OLD.id)) THEN
    RAISE EXCEPTION 'recepcion_de_cadena' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_recepcion_de_la_cadena() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER descuentos_recepcion_de_la_cadena BEFORE UPDATE OF fecha_de_notificacion ON planilla.descuentos_programados
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_recepcion_de_la_cadena();
