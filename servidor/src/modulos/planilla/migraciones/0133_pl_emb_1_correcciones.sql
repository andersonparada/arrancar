-- PL-EMB-1, pasos 3a y 3b (docs/modulos/diseno-planilla.md §43.3 c y §43.4): lo que faltaba de la segunda persona, la
-- resolución que de verdad ordena cesar, el candado de la persona y los alimentos que llegan después de un embargo común.

-- ¿La persona tiene dinero retenido por cualquier embargo, de cualquier clase y estado, sin entregar? Con él, mover las
-- fechas de cualquiera de sus órdenes puede soltar ese dinero.
CREATE FUNCTION planilla.hay_dinero_de_embargo_sin_entregar(persona uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND o.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.retenido_sin_entregar(o.id) > 0);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_dinero_de_embargo_sin_entregar(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Reemplaza a la de 0131: `nuevo` puede traer también columnas de la orden (la entrega, el alcance y los atrasos), y las
-- fechas piden segunda persona habiendo dinero de cualquier embargo de la persona sin entregar.
CREATE OR REPLACE FUNCTION planilla.tipos_por_autorizar(descuento uuid, nuevo jsonb)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  n planilla.descuentos_programados%ROWTYPE;
  antes jsonb;
  despues jsonb;
  con_dinero boolean;
  de_embargo boolean;
  comun boolean;
  cambian text[];
  tipos text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = descuento AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun');
  IF d.id IS NULL THEN RETURN tipos; END IF;
  antes := coalesce((SELECT to_jsonb(o) FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = d.id), '{}'::jsonb)
    || to_jsonb(d);
  despues := antes || nuevo;
  n := jsonb_populate_record(d, nuevo);
  SELECT coalesce(array_agg(c), ARRAY[]::text[]) INTO cambian FROM jsonb_object_keys(despues) c
   WHERE NOT planilla.mismo_valor(antes -> c, despues -> c);
  IF n.estado IS DISTINCT FROM d.estado AND n.estado IN ('terminado', 'anulado') THEN
    IF planilla.embargo_compite(d.id, CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END)
       OR planilla.retenido_sin_entregar(d.id) > 0 THEN
      tipos := tipos || CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END::text;
    END IF;
  END IF;
  de_embargo := planilla.hay_dinero_de_embargo_sin_entregar(d.trabajador_id);
  comun := planilla.hay_dinero_comun_sin_entregar(d.trabajador_id);
  IF cambian && ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'] THEN
    con_dinero := de_embargo OR planilla.descuento_aplicado(d.id)
      OR (planilla.es_alimentos_privilegiados(d) IS DISTINCT FROM planilla.es_alimentos_privilegiados(n)
        AND planilla.embargo_compite(d.id, 'terminar'));
    IF 'fecha_de_notificacion' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_recepcion')) THEN
      tipos := tipos || 'corregir_recepcion'::text;
    END IF;
    IF 'alimentos_atrasados_desde' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_alimentos_atrasados')) THEN
      tipos := tipos || 'corregir_alimentos_atrasados'::text;
    END IF;
  END IF;
  IF comun AND cambian && ARRAY['trae_atrasos', 'monto_de_atrasos']
     AND NOT 'corregir_alimentos_atrasados' = ANY (tipos) THEN
    tipos := tipos || 'corregir_alimentos_atrasados'::text;
  END IF;
  IF comun AND cambian && planilla.columnas_de_autorizacion('corregir_alcance') THEN
    tipos := tipos || 'corregir_alcance'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('cambiar_entrega') AND planilla.descuento_aplicado(d.id) THEN
    tipos := tipos || 'cambiar_entrega'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('corregir_lo_que_pide')
     AND (planilla.embargo_compite(d.id, 'corregir_lo_que_pide')
       OR (de_embargo AND 'fecha_de_inicio' = ANY (cambian))) THEN
    tipos := tipos || 'corregir_lo_que_pide'::text;
  END IF;
  RETURN tipos;
END;
$$;
--> statement-breakpoint
-- Reemplaza a la de 0092: en un embargo ya aplicado, las dos fechas que ordenan sí se corrigen, pero solo con la
-- autorización exacta dada en esta transacción. Lo demás sigue cerrado.
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id',
                         'causa_del_cierre', 'abono_que_cerro_id', 'fecha_de_anulacion', 'anulado_por', 'actualizado_en', 'actualizado_por'];
  fechas text[] := ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RETURN NEW;
  END IF;
  IF NOT planilla.descuento_aplicado(OLD.id) THEN RETURN NEW; END IF;
  -- El monto que una condonación al corregir le había quitado y que se anula en esta misma transacción.
  IF NEW.estado <> 'anulado'
     AND (to_jsonb(NEW) - libres - 'monto_total') = (to_jsonb(OLD) - libres - 'monto_total')
     AND NEW.monto_total = OLD.monto_total + (
       SELECT sum(c.monto) FROM planilla.condonaciones c
        WHERE c.descuento_id = OLD.id AND c.origen = 'corregir' AND c.estado = 'anulada' AND c.anulada_en = now()) THEN
    RETURN NEW;
  END IF;
  IF OLD.clase IN ('embargo_alimentos', 'embargo_comun') AND NEW.estado = OLD.estado
     AND (to_jsonb(NEW) - libres - fechas) = (to_jsonb(OLD) - libres - fechas)
     AND (NEW.fecha_de_notificacion IS NOT DISTINCT FROM OLD.fecha_de_notificacion
       OR planilla.autorizacion_exacta(OLD.id, 'corregir_recepcion', to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL)
     AND (NEW.alimentos_atrasados_desde IS NOT DISTINCT FROM OLD.alimentos_atrasados_desde
       OR planilla.autorizacion_exacta(OLD.id, 'corregir_alimentos_atrasados', to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
-- Terminar un embargo lo ordena un levantamiento, o una reducción o aclaración, que ya rija (en hora de Guatemala): una
-- orden de no pagar o de reparto no hace cesar nada, y antes de su fecha se sigue reteniendo.
CREATE FUNCTION planilla.ordena_cesar(resolucion uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.resoluciones_de_embargos r
     WHERE r.id = resolucion AND r.tipo IN ('levantamiento', 'reduccion_o_aclaracion')
       AND (r.deja_de_retener_desde IS NULL
         OR r.deja_de_retener_desde <= (now() AT TIME ZONE 'America/Guatemala')::date));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordena_cesar(uuid) FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION planilla.verificar_resolucion_de_terminacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT planilla.ordena_cesar(NEW.resolucion_id) THEN
    RAISE EXCEPTION 'resolucion_no_ordena_cesar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_resolucion_de_terminacion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER verificar_resolucion_de_terminacion BEFORE INSERT ON planilla.autorizaciones_de_embargos
  FOR EACH ROW WHEN (NEW.tipo = 'terminar') EXECUTE FUNCTION planilla.verificar_resolucion_de_terminacion();
--> statement-breakpoint
-- El candado de la persona antes de registrar un embargo: dos altas a la vez no se verían entre sí al preguntar si una
-- queda antes que la otra.
CREATE FUNCTION planilla.bloquear_persona(persona uuid)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  PERFORM 1 FROM planilla.trabajadores t
   WHERE t.id = persona AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     FOR UPDATE;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.bloquear_persona(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.bloquear_persona(uuid) TO arrancar_app;
--> statement-breakpoint
-- Reemplaza a la de 0120: si la planilla lleva la devolución de un embargo, toma primero el candado de la persona, como
-- todo lo que mueve lo retenido (§43.4).
CREATE OR REPLACE FUNCTION planilla.bloquear_descuentos_de_la_planilla(planilla uuid)
RETURNS bigint LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*) FROM (
    SELECT t.id FROM planilla.trabajadores t
     WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND t.id IN (
         SELECT d.trabajador_id FROM planilla.abonos_y_reintegros a
           JOIN planilla.descuentos_programados d
             ON d.id = a.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
          WHERE a.empresa_id = t.empresa_id AND a.tipo = 'reintegro' AND a.estado = 'vigente'
            AND a.novedad_id IN (SELECT l.novedad_id FROM planilla.lineas_de_recibo l
                                   JOIN planilla.recibos rc ON rc.id = l.recibo_id
                                  WHERE rc.planilla_id = planilla AND rc.vigente AND l.novedad_id IS NOT NULL))
     ORDER BY t.id FOR UPDATE) personas;
  SELECT count(*) FROM (
    SELECT d.id
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (d.id IN (SELECT l.descuento_programado_id
                       FROM planilla.lineas_de_recibo l
                       JOIN planilla.recibos rc ON rc.id = l.recibo_id
                      WHERE rc.planilla_id = planilla AND rc.vigente AND l.descuento_programado_id IS NOT NULL)
         OR (d.estado = 'vigente'
             AND d.trabajador_id IN (SELECT rc.trabajador_id FROM planilla.recibos rc
                                      WHERE rc.planilla_id = planilla AND rc.vigente)))
     ORDER BY d.id
       FOR UPDATE) bloqueados;
$$;
--> statement-breakpoint
-- Reemplaza a la de 0129. Unos alimentos con prioridad que llegan después de un embargo común solo alcanzan lo común de
-- un período si rigen desde ese período o antes (sin decirlo el oficio, desde el período en que se recibió), traen
-- atrasos de hasta seis meses, el oficio alcanza lo retenido o no está claro (§43.15, respuesta 2).
CREATE OR REPLACE FUNCTION planilla.hubo_otro_embargo(linea uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
     WHERE l.id = linea AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (EXISTS (
          SELECT 1 FROM planilla.descuentos_programados o
            LEFT JOIN planilla.ordenes_de_embargo x ON x.descuento_id = o.id
           WHERE o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
             AND o.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.orden_que_cuenta(o.id, rc.periodo_desde)
             AND CASE
               WHEN planilla.es_alimentos_privilegiados(o) AND NOT planilla.es_alimentos_privilegiados(d)
                    AND o.fecha_de_notificacion > d.fecha_de_notificacion
                 THEN x.descuento_id IS NULL OR x.por_completar OR x.alcanza_lo_retenido = 'si'
                   OR x.inicio_segun_el_oficio = 'no_esta_claro' OR x.trae_atrasos IN ('si', 'no_esta_claro')
                   OR x.rige_desde <= rc.periodo_hasta
                   OR (x.inicio_segun_el_oficio = 'no_lo_dice' AND o.fecha_de_notificacion <= rc.periodo_hasta)
               ELSE o.fecha_de_notificacion <= rc.periodo_hasta OR o.fecha_de_inicio <= rc.periodo_hasta
                 OR (o.clase = 'embargo_alimentos' AND (x.descuento_id IS NULL OR x.por_completar
                   OR x.alcanza_lo_retenido = 'si' OR x.inicio_segun_el_oficio = 'no_esta_claro'
                   OR x.rige_desde <= rc.periodo_hasta OR x.trae_atrasos = 'no_esta_claro'
                   OR (x.trae_atrasos = 'si' AND planilla.es_alimentos_privilegiados(o))))
             END)
       OR EXISTS (
          SELECT 1 FROM planilla.resoluciones_de_embargos r
           WHERE r.empresa_id = d.empresa_id AND r.tipo = 'no_pagar' AND r.anulada_en IS NULL
             AND (r.descuento_id = d.id OR EXISTS (
               SELECT 1 FROM planilla.ordenes_de_la_resolucion n
                WHERE n.resolucion_id = r.id AND n.descuento_id = d.id)))));
$$;
