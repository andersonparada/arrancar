-- PL-EMB-2: el dinero retenido por una orden pasa a otra que la resolución favorece.
-- Las reasignaciones que surtieron efecto, también las que se quitaron (con su día).
CREATE FUNCTION planilla.reasignaciones()
RETURNS TABLE (id uuid, origen uuid, destino uuid, linea_id uuid, recibo_id uuid, monto numeric, dia date, quitada_el date)
LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT a.id, a.descuento_id, a.orden_destino_id, a.linea_de_recibo_id, l.recibo_id, a.monto,
         (a.resuelta_en AT TIME ZONE 'America/Guatemala')::date,
         (SELECT (q.resuelta_en AT TIME ZONE 'America/Guatemala')::date FROM planilla.autorizaciones_de_embargos q
           WHERE q.deja_sin_efecto_a_id = a.id AND q.tipo = 'quitar_autorizacion' AND q.estado = 'autorizada')
    FROM planilla.autorizaciones_de_embargos a
    JOIN planilla.lineas_de_recibo l ON l.id = a.linea_de_recibo_id
   WHERE a.tipo = 'reasignar' AND a.estado IN ('autorizada', 'sin_efecto') AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
-- Lo que la orden recibió de otras menos lo que pasó a otras.
CREATE FUNCTION planilla.reasignado_neto(la_orden uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(CASE WHEN r.destino = la_orden THEN r.monto ELSE -r.monto END), 0)::numeric(14, 2)
    FROM planilla.reasignaciones() r
   WHERE r.quitada_el IS NULL AND (r.destino = la_orden OR r.origen = la_orden);
$$;
--> statement-breakpoint
CREATE FUNCTION planilla.reasignado_de_la_linea(la_linea uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(r.monto), 0)::numeric(14, 2) FROM planilla.reasignaciones() r
   WHERE r.linea_id = la_linea AND r.quitada_el IS NULL;
$$;
--> statement-breakpoint
-- La resolución nombra a las dos órdenes, favorece a la que recibe y no a la que pierde; y nada posterior lo detiene.
CREATE FUNCTION planilla.resolucion_permite_reasignar(la_resolucion uuid, la_linea uuid, el_destino uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.lineas_de_recibo l
      JOIN planilla.resoluciones_de_embargos r ON r.id = la_resolucion AND r.empresa_id = l.empresa_id
     WHERE l.id = la_linea AND r.anulada_en IS NULL AND r.tipo <> 'no_pagar'
       AND (r.destino_de_lo_retenido IS NULL OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado'))
       AND EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = el_destino AND n.favorecida)
       AND EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = l.descuento_programado_id AND NOT n.favorecida)
       AND NOT EXISTS (
         SELECT 1 FROM planilla.resoluciones_de_embargos q
          WHERE q.empresa_id = l.empresa_id AND q.anulada_en IS NULL
            AND ((q.tipo = 'no_pagar' AND q.recibida_el > r.recibida_el
                  AND (q.descuento_id IN (l.descuento_programado_id, el_destino) OR EXISTS (
                    SELECT 1 FROM planilla.ordenes_de_la_resolucion n WHERE n.resolucion_id = q.id
                       AND n.descuento_id IN (l.descuento_programado_id, el_destino))))
              OR (q.destino_de_lo_retenido = 'devolver_al_trabajador'
                  AND (q.descuento_id = l.descuento_programado_id OR EXISTS (
                    SELECT 1 FROM planilla.ordenes_de_la_resolucion n WHERE n.resolucion_id = q.id
                       AND n.descuento_id = l.descuento_programado_id))))));
$$;
--> statement-breakpoint
-- Todavía sirve para pagar: la resolución sigue y a quién se entrega es lo que vio quien la autorizó.
CREATE FUNCTION planilla.reasignacion_sirve(la_autorizacion uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.autorizaciones_de_embargos a
      JOIN planilla.descuentos_programados d ON d.id = a.orden_destino_id
      JOIN planilla.ordenes_de_embargo o ON o.descuento_id = d.id
     WHERE a.id = la_autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.tipo = 'reasignar' AND a.estado = 'autorizada'
       AND planilla.resolucion_permite_reasignar(a.resolucion_id, a.linea_de_recibo_id, a.orden_destino_id)
       AND o.entrega_ordenada IS NOT DISTINCT FROM a.entrega_vista
       AND o.receptor_ordenado IS NOT DISTINCT FROM a.receptor_visto
       AND o.cuenta_de_entrega IS NOT DISTINCT FROM a.cuenta_vista
       AND o.receptor_fijado_por IS NOT DISTINCT FROM a.receptor_fijado_por_visto
       AND d.beneficiario_tercero_id IS NOT DISTINCT FROM a.beneficiario_visto_id
       AND (a.entrega_vista <> 'al_beneficiario' OR planilla.nombre_para_entregar(d.id) IS NOT DISTINCT FROM a.receptor_visto));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reasignacion_sirve(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reasignacion_sirve(uuid) TO arrancar_app;
--> statement-breakpoint
-- Las condiciones de la orden que pierde, de la que recibe y de la línea. Cuánto toma cada una lo mide la aplicación.
CREATE FUNCTION planilla.verificar_reasignacion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  l planilla.lineas_de_recibo%ROWTYPE;
  origen planilla.descuentos_programados%ROWTYPE;
  destino planilla.descuentos_programados%ROWTYPE;
  entrega text;
  incompleta boolean;
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[a.descuento_id, a.orden_destino_id], ARRAY[a.linea_de_recibo_id]);
  SELECT x.* INTO l FROM planilla.lineas_de_recibo x
    JOIN planilla.recibos rc ON rc.id = x.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE x.id = a.linea_de_recibo_id;
  IF l.id IS NULL THEN RAISE EXCEPTION 'linea_sin_aprobar' USING ERRCODE = 'AR010'; END IF;
  SELECT * INTO origen FROM planilla.descuentos_programados WHERE id = a.descuento_id;
  SELECT * INTO destino FROM planilla.descuentos_programados WHERE id = a.orden_destino_id AND empresa_id = a.empresa_id;
  IF destino.id IS NULL OR destino.id = origen.id OR destino.trabajador_id <> origen.trabajador_id
     OR destino.clase NOT IN ('embargo_alimentos', 'embargo_comun') OR destino.estado <> 'vigente'
     OR planilla.orden_por_error(destino.id) OR planilla.orden_por_error(origen.id)
     OR coalesce(origen.causa_del_cierre IN ('planilla', 'abono'), false)
     OR (origen.clase = 'embargo_alimentos' AND destino.clase = 'embargo_comun' AND origen.estado = 'vigente')
     OR planilla.linea_tras_el_cese(l.id)
     OR EXISTS (SELECT 1 FROM planilla.recibos rc JOIN planilla.planillas p ON p.id = rc.planilla_id
          WHERE rc.id = l.recibo_id AND (p.tipo = 'finiquito'
             OR p.fecha_de_devengo > (now() AT TIME ZONE 'America/Guatemala')::date)) THEN
    RAISE EXCEPTION 'reasignacion_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  SELECT o.entrega_ordenada, o.por_completar INTO entrega, incompleta
    FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = destino.id;
  IF incompleta THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  IF entrega IS NULL OR entrega = 'no_lo_dice' THEN RAISE EXCEPTION 'entrega_no_lo_dice' USING ERRCODE = 'AR010'; END IF;
  IF NOT planilla.resolucion_permite_reasignar(a.resolucion_id, l.id, destino.id) THEN
    RAISE EXCEPTION 'resolucion_no_favorece' USING ERRCODE = 'AR010';
  END IF;
  IF a.monto + planilla.pagado_de_la_linea(l.id) + coalesce((SELECT sum(x.monto - coalesce((SELECT sum(n.monto)
           FROM planilla.renglones_de_pago_de_retencion n
           JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
          WHERE n.autorizacion_id = x.id), 0)) FROM planilla.autorizaciones_de_embargos x
        WHERE x.linea_de_recibo_id = l.id AND x.tipo = 'liberar' AND x.estado = 'autorizada'
          AND planilla.liberacion_sirve(x.id)), 0) > l.monto THEN
    RAISE EXCEPTION 'reasignacion_excede_la_linea' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
-- El pago de lo reasignado: solo renglones de reasignaciones hacia la orden que se paga, que todavía sirven, a su
-- beneficiario, sin pasar de lo reasignado y por una persona que no lo autorizó.
CREATE FUNCTION planilla.revisar_pago_de_lo_reasignado(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
     WHERE n.pago_id = el_pago.id AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos a
         JOIN planilla.lineas_de_recibo l ON l.id = a.linea_de_recibo_id
         JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
         JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
        WHERE a.id = n.autorizacion_id AND a.tipo = 'reasignar' AND a.empresa_id = n.empresa_id
          AND a.linea_de_recibo_id = n.linea_de_recibo_id AND a.orden_destino_id = n.descuento_id
          AND n.descuento_id = el_pago.descuento_id AND el_pago.de_embargo
          AND a.beneficiario_visto_id = el_pago.beneficiario_tercero_id
          AND n.beneficiario_acreditado_id = el_pago.beneficiario_tercero_id
          AND l.localidad_id = n.localidad_id AND l.grupo_de_pago_id = n.grupo_de_pago_id
          AND n.en_disputa_al_pagar = 0)) THEN
    RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND NOT planilla.reasignacion_sirve(a.id)) THEN
    RAISE EXCEPTION 'reasignacion_ya_no_sirve' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND (a.resuelta_por IS NULL OR a.resuelta_por = el_pago.creado_por)) THEN
    RAISE EXCEPTION 'paga_quien_libero' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND a.monto < (
       SELECT sum(x.monto) FROM planilla.renglones_de_pago_de_retencion x
         JOIN planilla.pagos_de_retenciones g ON g.id = x.pago_id AND g.estado = 'vigente'
        WHERE x.autorizacion_id = a.id)) THEN
    RAISE EXCEPTION 'pago_excede_lo_liberado' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.aportes_de_los_descuentos()
RETURNS TABLE (descuento_id uuid, recibo_id uuid, monto numeric) LANGUAGE sql STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT l.descuento_programado_id, l.recibo_id, l.monto FROM planilla.lineas_de_recibo l
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.descuento_programado_id IS NOT NULL
  UNION ALL SELECT r.origen, r.recibo_id, -r.monto FROM planilla.reasignaciones() r WHERE r.quitada_el IS NULL
  UNION ALL SELECT r.destino, r.recibo_id, r.monto FROM planilla.reasignaciones() r WHERE r.quitada_el IS NULL;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.retenido_sin_entregar(descuento uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(l.monto), 0) FROM planilla.lineas_de_recibo l
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE l.descuento_programado_id = descuento AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
    - (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar'))
    - (SELECT coalesce(sum(n.monto), 0) FROM planilla.renglones_de_pago_de_retencion n
        JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
       WHERE n.descuento_id = descuento AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
    + planilla.reasignado_neto(descuento))::numeric(14, 2);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.hay_reintegros_sin_respaldo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)
       AND (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
             WHERE a.descuento_id = d.id AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar'))
         + (SELECT coalesce(sum(n.monto), 0) FROM planilla.renglones_de_pago_de_retencion n
              JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
             WHERE n.descuento_id = d.id)
         - planilla.reasignado_neto(d.id)
         > (SELECT coalesce(sum(l.monto), 0)
              FROM planilla.lineas_de_recibo l
              JOIN planilla.recibos rc ON rc.id = l.recibo_id
              JOIN planilla.planillas p ON p.id = rc.planilla_id
             WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.id <> planilla
               AND p.estado IN ('aprobada', 'pagada')));
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.saldo_minimo(la_orden uuid, la_fecha date, por_aprobar uuid, por_anular uuid, anulada_el date)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT l.recibo_id, l.monto FROM planilla.lineas_de_recibo l
     WHERE l.descuento_programado_id = la_orden AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    UNION ALL
    SELECT l.recibo_id, -l.monto FROM planilla.abonos_y_reintegros a
      JOIN planilla.lineas_de_recibo l ON l.novedad_id = a.novedad_id AND l.empresa_id = a.empresa_id
     WHERE a.descuento_id = la_orden AND a.tipo = 'reintegro' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), en_planillas AS (
    SELECT x.monto, p.fecha_de_devengo AS devengo,
           CASE WHEN p.id = por_anular THEN greatest(anulada_el, p.fecha_de_devengo)
                WHEN p.estado = 'anulada' THEN greatest(p.fecha_de_anulacion, p.fecha_de_devengo) END AS anulacion
      FROM suyas x
      JOIN planilla.recibos rc ON rc.id = x.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE (p.estado IN ('aprobada', 'pagada') AND rc.vigente) OR (p.estado = 'anulada' AND p.aprobada_en IS NOT NULL)
        OR (p.id = por_aprobar AND rc.vigente)
  ), directos AS (
    SELECT a.monto, coalesce(a.fecha_de_pago, a.fecha) AS dia, a.estado, a.fecha_de_anulacion
      FROM planilla.abonos_y_reintegros a
     WHERE a.descuento_id = la_orden AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.tipo = 'reintegro' AND a.novedad_id IS NULL
       AND a.estado <> 'por_pagar' AND NOT (a.estado = 'anulado' AND a.forma = 'por_banco')
  ), pagados AS (
    SELECT n.monto, g.fecha, g.estado, g.fecha_de_anulacion FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id
     WHERE n.descuento_id = la_orden AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), movidas AS (
    SELECT CASE WHEN r.destino = la_orden THEN r.monto ELSE -r.monto END AS monto, r.dia, r.quitada_el
      FROM planilla.reasignaciones() r WHERE r.destino = la_orden OR r.origen = la_orden
  ), movimientos (dia, delta) AS (
    SELECT devengo, monto FROM en_planillas
    UNION ALL SELECT anulacion, -monto FROM en_planillas WHERE anulacion IS NOT NULL
    UNION ALL SELECT dia, -monto FROM directos
    UNION ALL SELECT fecha_de_anulacion, monto FROM directos WHERE estado = 'anulado'
    UNION ALL SELECT fecha, -monto FROM pagados
    UNION ALL SELECT fecha_de_anulacion, monto FROM pagados WHERE estado = 'anulado'
    UNION ALL SELECT dia, monto FROM movidas
    UNION ALL SELECT quitada_el, -monto FROM movidas WHERE quitada_el IS NOT NULL
    UNION ALL SELECT la_fecha, 0
  ), saldos AS (
    SELECT m.dia, sum(sum(m.delta)) OVER (ORDER BY m.dia) AS saldo FROM movimientos m GROUP BY m.dia
  )
  SELECT coalesce(min(c.saldo), 0)::numeric(14, 2) FROM saldos c WHERE c.dia >= la_fecha;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.pagado_de_la_linea(la_linea uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  -- Lo reasignado salió de la línea desde que se autorizó: su pago no cuenta otra vez.
  SELECT (coalesce(sum(n.monto), 0) + planilla.reasignado_de_la_linea(la_linea))::numeric(14, 2)
    FROM planilla.renglones_de_pago_de_retencion n
    JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
   WHERE n.linea_de_recibo_id = la_linea AND NOT EXISTS (
     SELECT 1 FROM planilla.autorizaciones_de_embargos a WHERE a.id = n.autorizacion_id AND a.tipo = 'reasignar');
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_liberacion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  l planilla.lineas_de_recibo%ROWTYPE;
  entrega text;
  incompleta boolean;
  tomado numeric(14, 2);
BEGIN
  SELECT x.* INTO l FROM planilla.lineas_de_recibo x
    JOIN planilla.recibos rc ON rc.id = x.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE x.id = a.linea_de_recibo_id;
  IF l.id IS NULL THEN RAISE EXCEPTION 'linea_sin_aprobar' USING ERRCODE = 'AR010'; END IF;
  SELECT o.entrega_ordenada, o.por_completar INTO entrega, incompleta
    FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id;
  IF incompleta THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  IF entrega IS NULL OR entrega = 'no_lo_dice' THEN RAISE EXCEPTION 'entrega_no_lo_dice' USING ERRCODE = 'AR010'; END IF;
  IF NOT planilla.resolucion_permite_liberar(a.resolucion_id, l.id) THEN
    IF planilla.linea_tras_el_cese(l.id) THEN RAISE EXCEPTION 'liberacion_tras_el_cese' USING ERRCODE = 'AR010'; END IF;
    RAISE EXCEPTION 'resolucion_no_favorece' USING ERRCODE = 'AR010';
  END IF;
  SELECT coalesce((SELECT sum(x.monto) FROM planilla.autorizaciones_de_embargos x
           WHERE x.linea_de_recibo_id = l.id AND x.tipo = 'liberar' AND x.id IS DISTINCT FROM a.id
             AND (x.estado = 'solicitada' OR (x.estado = 'autorizada' AND planilla.liberacion_sirve(x.id)))), 0)
       + coalesce((SELECT sum(n.monto) FROM planilla.renglones_de_pago_de_retencion n
           JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
          WHERE n.linea_de_recibo_id = l.id AND n.autorizacion_id IS NOT NULL AND n.autorizacion_id IS DISTINCT FROM a.id
            AND NOT planilla.liberacion_sirve(n.autorizacion_id)
            AND NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos y
                             WHERE y.id = n.autorizacion_id AND y.tipo = 'reasignar')), 0)
       + planilla.reasignado_de_la_linea(l.id) INTO tomado;
  IF a.monto > a.en_disputa_medido OR a.en_disputa_medido > l.monto OR tomado + a.monto > l.monto THEN
    RAISE EXCEPTION 'liberacion_excede_la_linea' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.revisar_cuanto_se_paga(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  r record;
  libre numeric(14, 2);
  liberado numeric(14, 2);
BEGIN
  FOR r IN
    SELECT l.monto AS linea, l.id AS linea_id,
           least(l.monto, greatest(coalesce(planilla.piso_de_disputa(l.id), 0), max(n.en_disputa_al_pagar))) AS disputa,
           bool_or(n.autorizacion_id IS NULL) AS entra_libre, bool_or(n.autorizacion_id IS NOT NULL) AS entra_liberado
      FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.lineas_de_recibo l ON l.id = n.linea_de_recibo_id
     WHERE n.pago_id = el_pago.id
     GROUP BY l.id, l.monto
  LOOP
    SELECT coalesce(sum(n.monto) FILTER (WHERE n.autorizacion_id IS NULL), 0),
           coalesce(sum(n.monto) FILTER (WHERE n.autorizacion_id IS NOT NULL), 0)
      INTO libre, liberado
      FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
     WHERE n.linea_de_recibo_id = r.linea_id AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos y WHERE y.id = n.autorizacion_id AND y.tipo = 'reasignar');
    IF r.entra_libre AND libre > r.linea - r.disputa THEN RAISE EXCEPTION 'pago_excede_lo_libre' USING ERRCODE = 'AR010'; END IF;
    IF r.entra_liberado AND liberado > r.disputa THEN RAISE EXCEPTION 'ya_no_esta_en_disputa' USING ERRCODE = 'AR010'; END IF;
    IF libre + liberado + planilla.reasignado_de_la_linea(r.linea_id) > r.linea THEN RAISE EXCEPTION 'pago_excede_la_linea' USING ERRCODE = 'AR010'; END IF;
  END LOOP;
  IF EXISTS (
    SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND a.monto < (
       SELECT sum(x.monto) FROM planilla.renglones_de_pago_de_retencion x
         JOIN planilla.pagos_de_retenciones g ON g.id = x.pago_id AND g.estado = 'vigente'
        WHERE x.autorizacion_id = a.id)) THEN
    RAISE EXCEPTION 'pago_excede_lo_liberado' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_renglones_de_retencion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  g planilla.pagos_de_retenciones%ROWTYPE;
BEGIN
  FOR g IN SELECT x.* FROM planilla.pagos_de_retenciones x WHERE x.id IN (SELECT n.pago_id FROM nuevos n) LOOP
    PERFORM planilla.bloquear_retenciones(
      ARRAY(SELECT n.descuento_id FROM nuevos n WHERE n.pago_id = g.id),
      ARRAY(SELECT n.linea_de_recibo_id FROM nuevos n WHERE n.pago_id = g.id));
    PERFORM 1 FROM planilla.autorizaciones_de_embargos a
     WHERE a.id IN (SELECT n.autorizacion_id FROM nuevos n WHERE n.pago_id = g.id) ORDER BY a.id FOR UPDATE;
    IF (SELECT count(*) FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = g.id)
         <> (SELECT count(*) FROM nuevos n WHERE n.pago_id = g.id)
       OR (SELECT sum(n.monto) FROM nuevos n WHERE n.pago_id = g.id) <> g.monto THEN
      RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
    END IF;
    IF EXISTS (SELECT 1 FROM nuevos n JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
                WHERE n.pago_id = g.id AND a.tipo = 'reasignar') THEN
      PERFORM planilla.revisar_pago_de_lo_reasignado(g);
      PERFORM planilla.revisar_entrega_del_pago(g);
      PERFORM planilla.revisar_quien_paga(g);
    ELSE
      PERFORM planilla.revisar_renglones_contra_lineas(g);
      PERFORM planilla.revisar_entrega_del_pago(g);
      PERFORM planilla.revisar_liberaciones_del_pago(g);
      PERFORM planilla.revisar_quien_paga(g);
      PERFORM planilla.revisar_cuanto_se_paga(g);
    END IF;
    PERFORM planilla.revisar_frenos_del_pago(g);
    PERFORM planilla.revisar_fechas_del_pago(g);
  END LOOP;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_solicitud_de_embargo(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  estado_de_la_orden text;
BEGIN
  SELECT d.estado INTO estado_de_la_orden FROM planilla.descuentos_programados d
   WHERE d.id = a.descuento_id AND d.empresa_id = a.empresa_id AND d.clase IN ('embargo_alimentos', 'embargo_comun');
  IF estado_de_la_orden IS NULL THEN RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010'; END IF;
  IF a.cambio IS NOT NULL AND NOT planilla.cambio_del_tipo(a.cambio, a.tipo) THEN
    RAISE EXCEPTION 'cambio_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'anular' AND (a.cambio IS NULL) <> (estado_de_la_orden = 'anulado') THEN
    RAISE EXCEPTION 'cambio_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF a.resolucion_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.resoluciones_de_embargos r
        WHERE r.id = a.resolucion_id AND r.empresa_id = a.empresa_id AND r.anulada_en IS NULL
          AND (r.descuento_id = a.descuento_id OR EXISTS (
            SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = a.descuento_id))) THEN
    RAISE EXCEPTION 'resolucion_de_otra_orden' USING ERRCODE = 'AR010';
  END IF;
  IF a.linea_de_recibo_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
        WHERE l.id = a.linea_de_recibo_id AND l.empresa_id = a.empresa_id
          AND l.descuento_programado_id = a.descuento_id) THEN
    RAISE EXCEPTION 'linea_de_otra_orden' USING ERRCODE = 'AR010';
  END IF;
  IF a.deja_sin_efecto_a_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos o
        WHERE o.id = a.deja_sin_efecto_a_id AND o.empresa_id = a.empresa_id AND o.descuento_id = a.descuento_id
          AND o.tipo IN ('liberar', 'reasignar', 'devolver') AND o.estado = 'autorizada') THEN
    RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo IN ('liberar', 'devolver') AND planilla.orden_por_error(a.descuento_id) THEN
    RAISE EXCEPTION 'orden_por_error' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'liberar' THEN PERFORM planilla.verificar_liberacion(a); END IF;
  IF a.tipo = 'reasignar' THEN PERFORM planilla.verificar_reasignacion(a); END IF;
  IF a.tipo = 'devolver' AND NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
       WHERE r.id = a.resolucion_id AND r.destino_de_lo_retenido = 'devolver_al_trabajador') THEN
    RAISE EXCEPTION 'resolucion_no_permite_devolver' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'terminar' THEN PERFORM planilla.verificar_resolucion_de_la_ficha(a); END IF;
  IF a.tipo = 'terminar' AND EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
       WHERE x.descuento_id = a.descuento_id AND x.tipo = 'terminar_por_error' AND x.estado = 'solicitada') THEN
    RAISE EXCEPTION 'terminacion_ya_pendiente' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'terminar_por_error' THEN
    IF estado_de_la_orden <> 'vigente' OR NOT planilla.descuento_aplicado(a.descuento_id)
       OR a.cambio -> 'nuevo' ->> 'causa_del_cierre' IS DISTINCT FROM 'error_de_registro' THEN
      RAISE EXCEPTION 'error_solo_en_orden_aplicada' USING ERRCODE = 'AR010';
    END IF;
    IF EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
        WHERE x.descuento_id = a.descuento_id AND x.tipo = 'terminar' AND x.estado = 'solicitada') THEN
      RAISE EXCEPTION 'terminacion_ya_pendiente' USING ERRCODE = 'AR010';
    END IF;
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.revisar_al_autorizar(a planilla.autorizaciones_de_embargos)
RETURNS planilla.autorizaciones_de_embargos LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF a.tipo IN ('liberar', 'reasignar', 'terminar_por_error') THEN
    PERFORM planilla.verificar_solicitud_de_embargo(a);
    IF a.documento_revisado IS NOT TRUE THEN RAISE EXCEPTION 'falta_revisar_el_documento' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.tipo = 'terminar' THEN PERFORM planilla.verificar_resolucion_de_la_ficha(a); END IF;
  IF a.tipo = 'cambiar_entrega' AND a.resolucion_id IS NULL AND a.documento_revisado IS NOT TRUE
     AND a.cambio -> 'anterior' ->> 'entrega_ordenada' = 'no_lo_dice' AND EXISTS (
       SELECT 1 FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id AND NOT o.por_completar) THEN
    RAISE EXCEPTION 'entrega_sin_resolucion' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo IN ('liberar', 'reasignar') THEN
    SELECT o.entrega_ordenada, o.receptor_ordenado, o.cuenta_de_entrega, o.receptor_fijado_por, d.beneficiario_tercero_id
      INTO a.entrega_vista, a.receptor_visto, a.cuenta_vista, a.receptor_fijado_por_visto, a.beneficiario_visto_id
      FROM planilla.ordenes_de_embargo o JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
     WHERE o.descuento_id = coalesce(a.orden_destino_id, a.descuento_id);
    IF a.entrega_vista = 'al_beneficiario'
       AND planilla.nombre_para_entregar(coalesce(a.orden_destino_id, a.descuento_id)) IS DISTINCT FROM a.receptor_visto THEN
      RAISE EXCEPTION 'liberacion_ya_no_sirve' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  RETURN a;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.exigir_otra_persona(a planilla.autorizaciones_de_embargos, usuario uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  fijo uuid;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = a.descuento_id;
  IF a.tipo IN ('liberar', 'reasignar') THEN
    SELECT o.receptor_fijado_por INTO fijo FROM planilla.ordenes_de_embargo o
     WHERE o.descuento_id = coalesce(a.orden_destino_id, a.descuento_id);
    IF fijo IS NULL THEN RAISE EXCEPTION 'receptor_sin_autor' USING ERRCODE = 'AR010'; END IF;
    IF fijo = usuario THEN RAISE EXCEPTION 'fijo_el_receptor' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.creado_por = usuario
     OR EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
                 WHERE r.id = a.resolucion_id AND (r.creado_por = usuario OR r.anulada_en IS NOT NULL))
     OR (a.tipo = 'alta_anterior' AND (d.creado_por IS NULL OR d.creado_por = usuario))
     OR (a.tipo = 'anular' AND a.cambio IS NULL AND (d.anulado_por IS NULL OR d.anulado_por = usuario)) THEN
    RAISE EXCEPTION 'autoriza_otra_persona' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_planilla_con_retenciones()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  lineas uuid[] := ARRAY(SELECT l.id FROM planilla.recibos rc JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
                          WHERE rc.planilla_id = NEW.id AND l.descuento_programado_id IS NOT NULL);
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[]::uuid[], lineas);
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
       JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id
      WHERE n.linea_de_recibo_id = ANY (lineas)
        AND (g.estado = 'vigente' OR NEW.fecha_de_anulacion < g.fecha_de_anulacion))
     OR EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
      WHERE a.linea_de_recibo_id = ANY (lineas) AND a.tipo IN ('liberar', 'reasignar') AND a.estado IN ('solicitada', 'autorizada')) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.descuentos_de_terceros_de(la_planilla uuid)
RETURNS TABLE (descuento_id uuid, con_reintegro boolean)
LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT l.descuento_programado_id AS retenido, a.descuento_id AS devuelto
      FROM planilla.recibos rc
      JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
      LEFT JOIN planilla.abonos_y_reintegros a ON a.novedad_id = l.novedad_id AND a.tipo = 'reintegro' AND a.estado <> 'anulado'
     WHERE rc.planilla_id = la_planilla AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), todos AS (
    SELECT retenido AS id, false AS devuelto FROM suyas WHERE retenido IS NOT NULL
    UNION ALL SELECT devuelto, true FROM suyas WHERE devuelto IS NOT NULL
    UNION ALL SELECT r.destino, false FROM planilla.reasignaciones() r
      JOIN planilla.recibos x ON x.id = r.recibo_id AND x.planilla_id = la_planilla
  )
  SELECT t.id, bool_or(t.devuelto) FROM todos t
    JOIN planilla.descuentos_programados d ON d.id = t.id
     AND d.clase IN ('embargo_alimentos', 'embargo_comun', 'cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario')
   GROUP BY t.id;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.fecha_minima_para_anular_planilla(la_planilla uuid)
RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH propias AS (
    SELECT n.pago_id FROM planilla.recibos rc
      JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
      JOIN planilla.renglones_de_pago_de_retencion n ON n.linea_de_recibo_id = l.id
     WHERE rc.planilla_id = la_planilla AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), base AS (
    SELECT greatest(p.fecha_de_devengo, (SELECT max(g.fecha_de_anulacion) FROM planilla.pagos_de_retenciones g
             WHERE g.id IN (SELECT pago_id FROM propias))) AS dia
      FROM planilla.planillas p
     WHERE p.id = la_planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND NOT EXISTS (SELECT 1 FROM planilla.pagos_de_retenciones g
                        WHERE g.id IN (SELECT pago_id FROM propias) AND g.estado = 'vigente')
  ), movidos AS (
    SELECT descuento_id AS id FROM planilla.descuentos_de_terceros_de(la_planilla)
  ), candidatas AS (
    SELECT dia FROM base
    UNION SELECT unnest(ARRAY[p.fecha_de_devengo, p.fecha_de_anulacion]) FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE l.descuento_programado_id IN (SELECT id FROM movidos)
    UNION SELECT unnest(ARRAY[coalesce(a.fecha_de_pago, a.fecha), a.fecha_de_anulacion]) FROM planilla.abonos_y_reintegros a
     WHERE a.descuento_id IN (SELECT id FROM movidos)
    UNION SELECT unnest(ARRAY[g.fecha, g.fecha_de_anulacion]) FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id WHERE n.descuento_id IN (SELECT id FROM movidos)
    UNION SELECT unnest(ARRAY[r.dia, r.quitada_el]) FROM planilla.reasignaciones() r
     WHERE r.origen IN (SELECT id FROM movidos) OR r.destino IN (SELECT id FROM movidos)
  )
  -- De la más temprana en adelante y se detiene en la primera que sirve (`OFFSET 0`: ordena antes de medir).
  SELECT x.dia FROM (SELECT c.dia FROM candidatas c, base b WHERE c.dia >= b.dia ORDER BY c.dia OFFSET 0) x
   WHERE NOT EXISTS (SELECT 1 FROM movidos m
     WHERE planilla.saldo_minimo(m.id, x.dia, NULL, la_planilla, x.dia) < 0)
   LIMIT 1;
$$;
