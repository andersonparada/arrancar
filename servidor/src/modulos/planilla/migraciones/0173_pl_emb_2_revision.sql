-- PL-EMB-2, correcciones de la revisión: la orden de devolver solo detiene el traslado si llegó el mismo día o después;
-- con «entregar al juzgado» la orden que recibe entrega al juzgado; la continuación anulada o cerrada por error no cierra
-- la cadena; y un traslado autorizado o quitado obliga a calcular otra vez.
CREATE OR REPLACE FUNCTION planilla.resolucion_permite_reasignar(la_resolucion uuid, la_linea uuid, el_destino uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.lineas_de_recibo l
      JOIN planilla.resoluciones_de_embargos r ON r.id = la_resolucion AND r.empresa_id = l.empresa_id
     WHERE l.id = la_linea AND r.anulada_en IS NULL AND r.tipo <> 'no_pagar'
       AND (r.destino_de_lo_retenido IS NULL OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado'))
       AND (r.destino_de_lo_retenido IS DISTINCT FROM 'entregar_al_juzgado' OR EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o
             WHERE o.descuento_id = el_destino AND o.entrega_ordenada = 'al_juzgado'))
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
              OR (q.destino_de_lo_retenido = 'devolver_al_trabajador' AND q.recibida_el >= r.recibida_el
                  AND (q.descuento_id = l.descuento_programado_id OR EXISTS (
                    SELECT 1 FROM planilla.ordenes_de_la_resolucion n WHERE n.resolucion_id = q.id
                       AND n.descuento_id = l.descuento_programado_id))))));
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_reasignacion(a planilla.autorizaciones_de_embargos)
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
  IF entrega <> 'al_juzgado' AND EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
       WHERE r.id = a.resolucion_id AND r.destino_de_lo_retenido = 'entregar_al_juzgado') THEN
    RAISE EXCEPTION 'destino_no_deja_pagar' USING ERRCODE = 'AR010';
  END IF;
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
CREATE OR REPLACE FUNCTION planilla.verificar_continuacion()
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
     -- La anulada o cerrada por error de registro no cuenta: se puede volver a continuar.
     AND x.estado <> 'anulado' AND x.causa_del_cierre IS DISTINCT FROM 'error_de_registro'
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
CREATE OR REPLACE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     AND (((d.actualizado_en > p.calculada_en
            -- Autorizar o quitar un traslado cambia lo del mes y lo que le falta a las dos órdenes.
            OR EXISTS (
              SELECT 1 FROM planilla.autorizaciones_de_embargos a
               WHERE a.empresa_id = p.empresa_id AND a.tipo = 'reasignar' AND a.estado IN ('autorizada', 'sin_efecto')
                 AND d.id IN (a.descuento_id, a.orden_destino_id)
                 AND (a.resuelta_en > p.calculada_en OR EXISTS (
                   SELECT 1 FROM planilla.autorizaciones_de_embargos q
                    WHERE q.deja_sin_efecto_a_id = a.id AND q.tipo = 'quitar_autorizacion' AND q.estado = 'autorizada'
                      AND q.resuelta_en > p.calculada_en))))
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
                            ELSE d.fecha_de_inicio <= p.hasta END))))
       OR (p.tipo = 'finiquito'
           AND d.estado = 'vigente'
           AND d.clase IN ('embargo_alimentos', 'embargo_comun')
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                AND d.fecha_de_inicio > greatest((p.calculada_en AT TIME ZONE 'America/Guatemala')::date, rc.periodo_hasta)
                AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, (now() AT TIME ZONE 'America/Guatemala')::date))));
$$;
