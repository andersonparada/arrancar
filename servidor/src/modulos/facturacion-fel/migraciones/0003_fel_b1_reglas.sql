-- Una solicitud solo nace pendiente, no cambia de documento y solo pasa por las transiciones del diseño (§7.1). Con
-- esto la base impide reenviar lo que ya tiene autorización, aunque el motor se equivoque.
CREATE FUNCTION "facturacion_fel"."proteger_solicitud"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'pendiente' AND current_user = 'arrancar_app' THEN
      RAISE EXCEPTION 'Una solicitud nace pendiente' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF row(NEW.id, NEW.empresa_id, NEW.cuenta_id, NEW.operacion, NEW.clase, NEW.recurso_dueno, NEW.documento_dueno_id,
         NEW.tipo_dte, NEW.version_del_catalogo, NEW.huella_del_documento, NEW.emitido_en, NEW.solicitud_anulada_id,
         NEW.solicitada_por)
     IS DISTINCT FROM
     row(OLD.id, OLD.empresa_id, OLD.cuenta_id, OLD.operacion, OLD.clase, OLD.recurso_dueno, OLD.documento_dueno_id,
         OLD.tipo_dte, OLD.version_del_catalogo, OLD.huella_del_documento, OLD.emitido_en, OLD.solicitud_anulada_id,
         OLD.solicitada_por) THEN
    RAISE EXCEPTION 'Lo pedido en una solicitud no se cambia' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.conexion_id <> OLD.conexion_id AND NOT (OLD.estado = 'pendiente' AND OLD.intentos = 0) THEN
    RAISE EXCEPTION 'Lo que ya se intentó enviar se resuelve con su misma conexión' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.autorizacion IS NOT NULL AND NEW.autorizacion IS DISTINCT FROM OLD.autorizacion THEN
    RAISE EXCEPTION 'La autorización de un documento no se cambia' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.estado <> OLD.estado AND NOT (
    (OLD.estado = 'pendiente' AND (NEW.estado IN ('enviando', 'cancelada')
      -- Solo al restaurar una copia, con el dueño de la base: lo pendiente pudo haber salido después de la copia.
      OR (NEW.estado = 'incierta' AND current_user <> 'arrancar_app')))
    OR (OLD.estado = 'enviando' AND NEW.estado IN ('recibida', 'rechazada', 'incierta', 'pendiente'))
    OR (OLD.estado = 'incierta' AND NEW.estado IN ('recibida', 'rechazada', 'enviando', 'en_revision'))
    OR (OLD.estado = 'recibida' AND NEW.estado IN ('certificada', 'en_revision'))
    OR (OLD.estado = 'en_revision' AND (NEW.estado = 'certificada'
      OR (NEW.estado = 'enviando' AND OLD.motivo_de_revision = 'sin_respuesta')))
  ) THEN
    RAISE EXCEPTION 'Una solicitud no pasa de % a %', OLD.estado, NEW.estado USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "solicitudes_protegida" BEFORE INSERT OR UPDATE ON "facturacion_fel"."solicitudes"
  FOR EACH ROW EXECUTE FUNCTION "facturacion_fel"."proteger_solicitud"();--> statement-breakpoint
-- Toma el trabajo de todas las empresas, por turnos entre ellas. Solo devuelve identificadores. El candado hace que dos
-- trabajadores tomen uno tras otro, para que el cupo por empresa valga; lo pendiente pasa a «enviando» aquí mismo.
CREATE FUNCTION "facturacion_fel"."tomar_solicitudes"(limite integer, segundos integer, por_empresa integer, pausados text[])
RETURNS TABLE (id uuid, empresa_id uuid, cuenta_id uuid, solicitada_por uuid, operacion text, accion text, toma_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
#variable_conflict use_column
BEGIN
  IF limite NOT BETWEEN 1 AND 50 OR segundos NOT BETWEEN 1 AND 3600 OR por_empresa NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Cupo de toma fuera de rango' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('facturacion_fel.tomar_solicitudes', 0));
  RETURN QUERY
  WITH candidatas AS (
    SELECT s.id, s.proximo_intento_en,
           pg_catalog.row_number() OVER (PARTITION BY s.empresa_id ORDER BY s.proximo_intento_en, s.id) AS turno,
           (SELECT pg_catalog.count(*) FROM facturacion_fel.solicitudes o
             WHERE o.empresa_id = s.empresa_id AND o.tomada_hasta > pg_catalog.now()) AS en_curso
      FROM facturacion_fel.solicitudes s
      JOIN facturacion_fel.conexiones c ON c.id = s.conexion_id
     WHERE (s.toma_id IS NULL OR s.tomada_hasta <= pg_catalog.now())
       AND s.proximo_intento_en <= pg_catalog.now()
       AND ((s.estado IN ('pendiente', 'incierta') AND c.detenida_en IS NULL AND c.estado <> 'cerrada'
             AND NOT (c.certificador = ANY (pausados)))
         OR s.estado = 'recibida'
         OR (s.estado IN ('certificada', 'rechazada') AND s.clase = 'documento' AND s.entregada_al_dueno_en IS NULL))
  ), elegidas AS (
    SELECT c.id FROM candidatas c WHERE c.turno + c.en_curso <= por_empresa
     ORDER BY c.turno, c.proximo_intento_en, c.id LIMIT limite
  ), bloqueadas AS (
    SELECT s.id, s.estado FROM facturacion_fel.solicitudes s
     WHERE s.id IN (SELECT e.id FROM elegidas e)
       AND (s.toma_id IS NULL OR s.tomada_hasta <= pg_catalog.now())
       AND s.estado IN ('pendiente', 'incierta', 'recibida', 'certificada', 'rechazada')
       FOR UPDATE SKIP LOCKED
  )
  UPDATE facturacion_fel.solicitudes s
     SET estado = CASE WHEN s.estado = 'pendiente' THEN 'enviando' ELSE s.estado END,
         toma_id = pg_catalog.gen_random_uuid(),
         tomada_hasta = pg_catalog.now() + pg_catalog.make_interval(secs => segundos),
         actualizado_en = pg_catalog.now()
    FROM bloqueadas b
   WHERE s.id = b.id
  RETURNING s.id, s.empresa_id, s.cuenta_id, s.solicitada_por, s.operacion,
            CASE b.estado WHEN 'pendiente' THEN 'enviar' WHEN 'incierta' THEN 'consultar' WHEN 'recibida' THEN 'leer'
                          ELSE 'entregar' END,
            s.toma_id;
END;
$$;--> statement-breakpoint
-- Un turno vencido nunca vuelve a «pendiente»: lo que se estaba enviando pudo haber llegado.
CREATE FUNCTION "facturacion_fel"."vencer_tomas"() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
DECLARE
  cuantas integer;
BEGIN
  UPDATE facturacion_fel.solicitudes
     SET estado = CASE WHEN estado = 'enviando' THEN 'incierta' ELSE estado END,
         toma_id = NULL, tomada_hasta = NULL, actualizado_en = pg_catalog.now()
   WHERE tomada_hasta <= pg_catalog.now() OR (estado = 'enviando' AND toma_id IS NULL);
  GET DIAGNOSTICS cuantas = ROW_COUNT;
  RETURN cuantas;
END;
$$;--> statement-breakpoint
CREATE FUNCTION "facturacion_fel"."leer_contenido"(la_solicitud uuid, la_toma uuid)
RETURNS TABLE (documento jsonb, xml_enviado text, frases jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
  SELECT c.documento, c.xml_enviado, c.frases
    FROM facturacion_fel.solicitudes s
    JOIN facturacion_fel.contenidos_de_solicitud c ON c.solicitud_id = s.id
   WHERE s.id = la_solicitud AND s.toma_id = la_toma AND s.tomada_hasta > pg_catalog.now()
     AND s.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
CREATE FUNCTION "facturacion_fel"."leer_respuesta"(la_solicitud uuid, la_toma uuid) RETURNS bytea
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
  SELECT r.bytes
    FROM facturacion_fel.solicitudes s
    JOIN facturacion_fel.respuestas r ON r.solicitud_id = s.id
   WHERE s.id = la_solicitud AND s.toma_id = la_toma AND s.tomada_hasta > pg_catalog.now()
     AND s.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND r.bytes IS NOT NULL
   ORDER BY r.recibida_en DESC, r.id DESC
   LIMIT 1
$$;--> statement-breakpoint
CREATE FUNCTION "facturacion_fel"."liberar_respuestas"(la_solicitud uuid, la_toma uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
  UPDATE facturacion_fel.respuestas r
     SET bytes = NULL, actualizado_en = pg_catalog.now()
    FROM facturacion_fel.solicitudes s
   WHERE s.id = la_solicitud AND s.toma_id = la_toma AND r.solicitud_id = s.id AND s.xml_archivo_id IS NOT NULL
     AND s.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
-- Una copia restaurada no sabe qué salió después de hacerse: nada se envía sin que alguien lo revise (H1). Lo
-- pendiente queda incierto y todas las conexiones, detenidas. Solo la ejecuta el dueño de la base.
CREATE FUNCTION "facturacion_fel"."detener_tras_restaurar"() RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  UPDATE facturacion_fel.solicitudes
     SET estado = 'incierta', toma_id = NULL, tomada_hasta = NULL, actualizado_en = now()
   WHERE estado IN ('pendiente', 'enviando');
  UPDATE facturacion_fel.solicitudes SET toma_id = NULL, tomada_hasta = NULL WHERE toma_id IS NOT NULL;
  UPDATE facturacion_fel.conexiones
     SET detenida_en = now(), motivo_de_detencion = 'restauracion', actualizado_en = now()
   WHERE estado <> 'cerrada';
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "facturacion_fel"."tomar_solicitudes"(integer, integer, integer, text[]),
  "facturacion_fel"."vencer_tomas"(), "facturacion_fel"."leer_contenido"(uuid, uuid),
  "facturacion_fel"."leer_respuesta"(uuid, uuid), "facturacion_fel"."liberar_respuestas"(uuid, uuid),
  "facturacion_fel"."detener_tras_restaurar"() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "facturacion_fel"."tomar_solicitudes"(integer, integer, integer, text[]),
  "facturacion_fel"."vencer_tomas"(), "facturacion_fel"."leer_contenido"(uuid, uuid),
  "facturacion_fel"."leer_respuesta"(uuid, uuid), "facturacion_fel"."liberar_respuestas"(uuid, uuid)
  TO "arrancar_app";
