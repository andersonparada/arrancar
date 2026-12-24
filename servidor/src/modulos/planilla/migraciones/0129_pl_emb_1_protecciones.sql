-- PL-EMB-1, paso 1 (docs/modulos/diseno-planilla.md §43.4): lo que Drizzle no expresa de las tablas nuevas de los embargos.
-- Corre como el dueño de la base. Las funciones `security definer` sacan la empresa de `app.empresa_id`.

-- El CT art. 97 en la base: los alimentos presentes y los que se deban desde seis meses antes de recibir la orden. Es la
-- misma regla de `esAlimentosVigentes` (dominio).
CREATE FUNCTION planilla.es_alimentos_privilegiados(d planilla.descuentos_programados)
RETURNS boolean LANGUAGE sql STABLE
AS $$
  SELECT d.clase = 'embargo_alimentos' AND (d.alimentos_atrasados_desde IS NULL
    OR d.alimentos_atrasados_desde >= (coalesce(d.fecha_de_notificacion, d.fecha_de_inicio) - interval '6 months')::date);
$$;
--> statement-breakpoint
-- ¿La orden sigue contando para una que empieza en `desde_el`? La vigente; la terminada que estuvo vigente desde entonces;
-- y la anulada que nadie más confirmó como error de registro (§43.3 c).
CREATE FUNCTION planilla.orden_que_cuenta(descuento uuid, desde_el date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND (d.estado = 'vigente'
         OR (d.estado = 'terminado' AND (d.actualizado_en::date >= desde_el OR EXISTS (
              SELECT 1 FROM planilla.lineas_de_recibo l
                JOIN planilla.recibos rc ON rc.id = l.recibo_id
                JOIN planilla.planillas p ON p.id = rc.planilla_id
               WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada')
                 AND rc.periodo_hasta >= desde_el)))
         OR (d.estado = 'anulado' AND NOT EXISTS (
              SELECT 1 FROM planilla.autorizaciones_de_embargos a
               WHERE a.descuento_id = d.id AND a.tipo = 'anular' AND a.estado = 'autorizada'))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.orden_que_cuenta(uuid, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.orden_que_cuenta(uuid, date) TO arrancar_app;
--> statement-breakpoint
-- ¿La orden compite con otra para este tipo de cambio? Alimentos y comunes comparten margen: para lo que pide, terminar y
-- anular cuenta cualquier otro embargo vigente; para las fechas, otro de su clase que todavía cuenta (§43.3 c).
CREATE FUNCTION planilla.embargo_compite(descuento uuid, tipo text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
      JOIN planilla.descuentos_programados o
        ON o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id AND o.clase IN ('embargo_alimentos', 'embargo_comun')
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND CASE
         WHEN tipo IN ('corregir_lo_que_pide', 'terminar', 'anular') THEN o.estado = 'vigente'
         WHEN tipo IN ('corregir_recepcion', 'corregir_alimentos_atrasados', 'alta_anterior')
           THEN planilla.orden_que_cuenta(o.id, d.fecha_de_inicio)
             AND planilla.es_alimentos_privilegiados(o) = planilla.es_alimentos_privilegiados(d)
         ELSE false
       END);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.embargo_compite(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.embargo_compite(uuid, text) TO arrancar_app;
--> statement-breakpoint
-- ¿Hay otra orden que alcance el período de esta línea? Unos alimentos posteriores solo cuentan si lo alcanzan (§43.5), y
-- toda orden de no pagar que nombre la de la línea. Devuelve solo sí o no, sin depender del alcance de quien pregunta.
CREATE FUNCTION planilla.hubo_otro_embargo(linea uuid)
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
             AND (o.fecha_de_notificacion <= rc.periodo_hasta OR o.fecha_de_inicio <= rc.periodo_hasta
               OR (o.clase = 'embargo_alimentos' AND (x.descuento_id IS NULL OR x.por_completar
                 OR x.alcanza_lo_retenido = 'si' OR x.inicio_segun_el_oficio = 'no_esta_claro'
                 OR x.rige_desde <= rc.periodo_hasta OR x.trae_atrasos = 'no_esta_claro'
                 OR (x.trae_atrasos = 'si' AND planilla.es_alimentos_privilegiados(o))))))
       OR EXISTS (
          SELECT 1 FROM planilla.resoluciones_de_embargos r
           WHERE r.empresa_id = d.empresa_id AND r.tipo = 'no_pagar' AND r.anulada_en IS NULL
             AND (r.descuento_id = d.id OR EXISTS (
               SELECT 1 FROM planilla.ordenes_de_la_resolucion n
                WHERE n.resolucion_id = r.id AND n.descuento_id = d.id)))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hubo_otro_embargo(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hubo_otro_embargo(uuid) TO arrancar_app;
--> statement-breakpoint
-- El dinero retenido para un tercero que no se ha entregado: lo de planillas aprobadas menos lo reintegrado, también lo
-- que espera pago. No se recorta a cero: un negativo es lo que los disparadores deben ver (§43.4).
CREATE FUNCTION planilla.retenido_sin_entregar(descuento uuid)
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
          AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar')))::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.retenido_sin_entregar(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.retenido_sin_entregar(uuid) TO arrancar_app;
--> statement-breakpoint
-- ¿La persona tiene dinero de un embargo sin prioridad de alimentos sin entregar? Con él, cambiar lo que dicen unos
-- alimentos pide segunda persona.
CREATE FUNCTION planilla.hay_dinero_comun_sin_entregar(persona uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND o.clase IN ('embargo_alimentos', 'embargo_comun')
       AND NOT planilla.es_alimentos_privilegiados(o) AND planilla.retenido_sin_entregar(o.id) > 0);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_dinero_comun_sin_entregar(uuid) FROM PUBLIC;
--> statement-breakpoint
-- El candado, en un solo orden (§43.4): para embargos la persona (detiene también el alta de otra orden), luego sus
-- descuentos y luego los recibos. La aplicación no puede pedir `for update` sobre las líneas.
CREATE FUNCTION planilla.bloquear_retenciones(ordenes uuid[], lineas uuid[])
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  todos uuid[];
BEGIN
  SELECT array_agg(x.id) INTO todos FROM (
    SELECT unnest(ordenes) AS id
    UNION
    SELECT l.descuento_programado_id FROM planilla.lineas_de_recibo l WHERE l.id = ANY (lineas) AND l.empresa_id = empresa) x;
  PERFORM 1 FROM planilla.trabajadores t
   WHERE t.empresa_id = empresa AND t.id IN (
     SELECT d.trabajador_id FROM planilla.descuentos_programados d
      WHERE d.id = ANY (todos) AND d.empresa_id = empresa AND d.clase IN ('embargo_alimentos', 'embargo_comun'))
   ORDER BY t.id FOR UPDATE;
  PERFORM 1 FROM planilla.descuentos_programados d
   WHERE d.id = ANY (todos) AND d.empresa_id = empresa ORDER BY d.id FOR UPDATE;
  PERFORM 1 FROM planilla.recibos rc
   WHERE rc.empresa_id = empresa AND rc.id IN (
     SELECT l.recibo_id FROM planilla.lineas_de_recibo l WHERE l.id = ANY (lineas) AND l.empresa_id = empresa)
   ORDER BY rc.id FOR UPDATE;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.bloquear_retenciones(uuid[], uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.bloquear_retenciones(uuid[], uuid[]) TO arrancar_app;
--> statement-breakpoint
-- Las columnas que cada tipo de autorización puede cambiar (§43.3 c). Son los nombres de la base: así se comparan.
CREATE FUNCTION planilla.columnas_de_autorizacion(tipo text)
RETURNS text[] LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE tipo
    WHEN 'cambiar_entrega' THEN ARRAY['entrega_ordenada', 'receptor_ordenado', 'cuenta_de_entrega']
    WHEN 'corregir_recepcion' THEN ARRAY['fecha_de_notificacion']
    WHEN 'corregir_alimentos_atrasados' THEN ARRAY['alimentos_atrasados_desde', 'trae_atrasos', 'monto_de_atrasos']
    WHEN 'corregir_alcance' THEN ARRAY['inicio_segun_el_oficio', 'rige_desde', 'alcanza_lo_retenido']
    WHEN 'corregir_lo_que_pide' THEN ARRAY['forma', 'cuota', 'porcentaje', 'monto_total', 'fecha_de_inicio',
      'incluye_bonificacion', 'alcanza_aguinaldo_y_bono14', 'en_la_liquidacion', 'monto_en_la_liquidacion',
      'alcanza_indemnizacion']
    WHEN 'terminar' THEN ARRAY['estado', 'causa_del_cierre']
    WHEN 'anular' THEN ARRAY['estado', 'causa_del_cierre']
    ELSE ARRAY[]::text[]
  END;
$$;
--> statement-breakpoint
-- El dinero viaja como texto en la aplicación y como número en `to_jsonb`: se comparan por su valor.
CREATE FUNCTION planilla.mismo_valor(de_la_fila jsonb, pedido jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN jsonb_typeof(de_la_fila) = 'number' AND jsonb_typeof(pedido) = 'string'
      THEN CASE WHEN pedido #>> '{}' ~ '^-?[0-9]+([.][0-9]+)?$'
             THEN (pedido #>> '{}')::numeric = (de_la_fila #>> '{}')::numeric ELSE false END
    ELSE de_la_fila IS NOT DISTINCT FROM pedido
  END;
$$;
--> statement-breakpoint
-- Quién pidió la autorización, dada en esta misma transacción, que coincide campo por campo con el cambio de la fila:
-- todo lo que cambió de su tipo está en `nuevo`, y `anterior` y `nuevo` dicen la verdad. Nulo si no hay.
CREATE FUNCTION planilla.autorizacion_exacta(descuento uuid, tipo_buscado text, antes jsonb, despues jsonb)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT a.creado_por FROM planilla.autorizaciones_de_embargos a
   WHERE a.descuento_id = descuento AND a.tipo = tipo_buscado AND a.estado = 'autorizada' AND a.resuelta_en = now()
     AND NOT EXISTS (
       SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_buscado)) c
        WHERE despues ? c AND antes -> c IS DISTINCT FROM despues -> c AND NOT coalesce(a.cambio -> 'nuevo' ? c, false))
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(a.cambio -> 'nuevo') n
        WHERE despues ? n.key AND NOT planilla.mismo_valor(despues -> n.key, n.value))
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(a.cambio -> 'anterior') v
        WHERE antes ? v.key AND NOT planilla.mismo_valor(antes -> v.key, v.value))
   LIMIT 1;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.autorizacion_exacta(uuid, text, jsonb, jsonb) FROM PUBLIC;
--> statement-breakpoint
-- Disparador 1: quién registró lo pone la base, escriba lo que escriba la aplicación.
CREATE FUNCTION planilla.fijar_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  NEW.creado_por := usuario;
  NEW.creado_en := now();
  IF TG_TABLE_NAME = 'ordenes_de_embargo' THEN NEW.receptor_fijado_por := usuario; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.fijar_autoria_de_embargo() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.ordenes_de_embargo
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.resoluciones_de_embargos
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.ordenes_de_la_resolucion
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.autorizaciones_de_embargos
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.informes_al_juzgado
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
-- Una resolución no se reescribe: solo se anula, si ninguna autorización la usa. La orden de no pagar la anula otra persona.
CREATE FUNCTION planilla.proteger_resolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF OLD.anulada_en IS NOT NULL OR NEW.anulada_en IS NULL THEN
    RAISE EXCEPTION 'resolucion_no_se_reescribe' USING ERRCODE = 'AR010';
  END IF;
  IF usuario IS NULL OR (OLD.tipo = 'no_pagar' AND (OLD.creado_por IS NULL OR OLD.creado_por = usuario)) THEN
    RAISE EXCEPTION 'resolucion_la_anula_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
              WHERE a.resolucion_id = OLD.id AND a.estado IN ('solicitada', 'autorizada')) THEN
    RAISE EXCEPTION 'resolucion_en_uso' USING ERRCODE = 'AR010';
  END IF;
  NEW.anulada_en := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_resolucion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_resolucion BEFORE UPDATE ON planilla.resoluciones_de_embargos
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_resolucion();
--> statement-breakpoint
-- Las órdenes que nombra una resolución se agregan solo en la transacción que la crea y por la misma persona: nombrar otra
-- después ampliaría lo que se puede liberar sin otra autorización.
CREATE FUNCTION planilla.proteger_orden_de_la_resolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
                  WHERE r.id = NEW.resolucion_id AND r.empresa_id = NEW.empresa_id
                    AND r.creado_por = nullif(current_setting('app.usuario_id', true), '')::uuid AND r.creado_en = now()) THEN
    RAISE EXCEPTION 'resolucion_ya_registrada' USING ERRCODE = 'AR010';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
                  WHERE d.id = NEW.descuento_id AND d.empresa_id = NEW.empresa_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')) THEN
    RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_orden_de_la_resolucion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_orden_de_la_resolucion BEFORE INSERT ON planilla.ordenes_de_la_resolucion
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_orden_de_la_resolucion();
--> statement-breakpoint
-- El cambio trae `anterior` y `nuevo` con las mismas columnas, y solo las de su tipo.
CREATE FUNCTION planilla.cambio_del_tipo(cambio jsonb, tipo text)
RETURNS boolean LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN jsonb_typeof(cambio -> 'anterior') IS DISTINCT FROM 'object'
      OR jsonb_typeof(cambio -> 'nuevo') IS DISTINCT FROM 'object' THEN false
    ELSE (SELECT count(*) FROM jsonb_object_keys(cambio)) = 2
      AND (cambio -> 'nuevo') <> '{}'::jsonb
      AND ARRAY(SELECT jsonb_object_keys(cambio -> 'anterior') ORDER BY 1)
        = ARRAY(SELECT jsonb_object_keys(cambio -> 'nuevo') ORDER BY 1)
      AND ARRAY(SELECT jsonb_object_keys(cambio -> 'nuevo')) <@ planilla.columnas_de_autorizacion(tipo)
  END;
$$;
--> statement-breakpoint
-- Lo que se pide debe ser de esta orden y traer solo las columnas de su tipo.
CREATE FUNCTION planilla.verificar_solicitud_de_embargo(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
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
          AND o.tipo IN ('liberar', 'devolver') AND o.estado = 'autorizada') THEN
    RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_solicitud_de_embargo(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- Quien autoriza no pidió, no registró la resolución, no registró la orden que confirma como anterior ni anuló la orden
-- cuya anulación confirma. Un dato nulo bloquea.
CREATE FUNCTION planilla.exigir_otra_persona(a planilla.autorizaciones_de_embargos, usuario uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = a.descuento_id;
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
REVOKE EXECUTE ON FUNCTION planilla.exigir_otra_persona(planilla.autorizaciones_de_embargos, uuid) FROM PUBLIC;
--> statement-breakpoint
-- Disparador 2: toda autorización nace solicitada y sale de ahí una sola vez. Quién y cuándo los pone la base.
CREATE FUNCTION planilla.proteger_autorizacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'solicitada' OR NEW.resuelta_por IS NOT NULL OR NEW.resuelta_en IS NOT NULL
       OR NEW.motivo_de_resolucion IS NOT NULL THEN
      RAISE EXCEPTION 'autorizacion_nace_solicitada' USING ERRCODE = 'AR010';
    END IF;
    PERFORM planilla.verificar_solicitud_de_embargo(NEW);
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  IF OLD.estado = 'solicitada' AND NEW.estado IN ('autorizada', 'rechazada') THEN
    IF NEW.estado = 'autorizada' THEN PERFORM planilla.exigir_otra_persona(OLD, usuario); END IF;
    IF OLD.creado_por = usuario THEN RAISE EXCEPTION 'autoriza_otra_persona' USING ERRCODE = 'AR010'; END IF;
  ELSIF OLD.estado = 'solicitada' AND NEW.estado = 'retirada' THEN
    IF OLD.creado_por <> usuario THEN RAISE EXCEPTION 'solo_retira_quien_solicito' USING ERRCODE = 'AR010'; END IF;
  ELSIF OLD.estado = 'autorizada' AND NEW.estado = 'sin_efecto' THEN
    IF NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos q
                    WHERE q.deja_sin_efecto_a_id = OLD.id AND q.tipo = 'quitar_autorizacion'
                      AND q.estado = 'autorizada' AND q.resuelta_en = now())
       OR EXISTS (SELECT 1 FROM planilla.abonos_y_reintegros b
                   WHERE b.autorizacion_id = OLD.id AND b.estado <> 'anulado') THEN
      RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
    END IF;
    NEW.resuelta_por := OLD.resuelta_por;
    NEW.resuelta_en := OLD.resuelta_en;
    NEW.motivo_de_resolucion := OLD.motivo_de_resolucion;
    RETURN NEW;
  ELSE
    RAISE EXCEPTION 'autorizacion_ya_resuelta' USING ERRCODE = 'AR010';
  END IF;
  NEW.resuelta_por := usuario;
  NEW.resuelta_en := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_autorizacion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_autorizacion BEFORE INSERT OR UPDATE ON planilla.autorizaciones_de_embargos
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_autorizacion();
--> statement-breakpoint
-- Disparador 5: el receptor «al beneficiario» lo escribe la base; con la orden ya aplicada la entrega solo cambia con su
-- autorización exacta, igual que lo que dicen los alimentos habiendo dinero común sin entregar. Quién fijó el receptor
-- cambia solo si cambia la entrega; con autorización queda quien la pidió.
CREATE FUNCTION planilla.proteger_entrega_ordenada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  cambia boolean;
  pidio uuid;
  tipo_revisado text;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = NEW.descuento_id AND empresa_id = NEW.empresa_id;
  IF d.id IS NULL OR d.clase NOT IN ('embargo_alimentos', 'embargo_comun') THEN
    RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010';
  END IF;
  cambia := TG_OP = 'INSERT'
    OR (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
       IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  IF cambia AND NEW.entrega_ordenada = 'al_beneficiario' THEN
    NEW.receptor_ordenado := (SELECT t.nombre_mostrar FROM terceros.terceros t
                               WHERE t.id = d.beneficiario_tercero_id AND t.cuenta_id = d.cuenta_id);
  END IF;
  IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
    IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  pidio := planilla.autorizacion_exacta(d.id, 'cambiar_entrega', to_jsonb(OLD), to_jsonb(NEW));
  IF cambia AND pidio IS NULL AND planilla.descuento_aplicado(d.id) THEN
    RAISE EXCEPTION 'entrega_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.hay_dinero_comun_sin_entregar(d.trabajador_id) THEN
    FOREACH tipo_revisado IN ARRAY ARRAY['corregir_alcance', 'corregir_alimentos_atrasados'] LOOP
      IF EXISTS (SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_revisado)) c
                  WHERE to_jsonb(OLD) -> c IS DISTINCT FROM to_jsonb(NEW) -> c)
         AND planilla.autorizacion_exacta(d.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
        RAISE EXCEPTION 'datos_de_alimentos_sin_autorizar' USING ERRCODE = 'AR010';
      END IF;
    END LOOP;
  END IF;
  NEW.receptor_fijado_por := CASE WHEN cambia THEN coalesce(pidio, nullif(current_setting('app.usuario_id', true), '')::uuid) ELSE OLD.receptor_fijado_por END;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_entrega_ordenada() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_entrega_ordenada BEFORE INSERT OR UPDATE ON planilla.ordenes_de_embargo
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_entrega_ordenada();
--> statement-breakpoint
-- Que exista una autorización ya revela un litigio y su rastro se conserva mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.autorizaciones-de-embargos', 'Quién pidió y quién autorizó mover o dejar de retener dinero de un embargo se conserva mientras exista la empresa (Código de Trabajo, art. 97; CPCyM art. 307)')
ON CONFLICT DO NOTHING;
