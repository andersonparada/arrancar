-- FEL-C14: al cambiar de certificador, lo que sigue pendiente (nunca llegó al anterior, aunque se haya intentado) pasa
-- a la conexión nueva; lo demás se resuelve en la suya.
CREATE OR REPLACE FUNCTION "facturacion_fel"."proteger_solicitud"() RETURNS trigger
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
  IF NEW.conexion_id <> OLD.conexion_id AND OLD.estado <> 'pendiente' THEN
    RAISE EXCEPTION 'Lo que pudo haber salido se resuelve con su misma conexión' USING ERRCODE = 'check_violation';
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
-- Mientras haya algo sin terminar de certificar no se apaga Factura electrónica, Ventas ni el Libro. Solo cuenta, y solo
-- de la cuenta de la transacción.
CREATE FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT s.empresa_id)::integer
    FROM facturacion_fel.solicitudes s
    JOIN core.empresas e ON e.id = s.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND s.clase = 'documento'
     AND (s.estado IN ('pendiente', 'enviando', 'incierta', 'recibida', 'en_revision')
       OR (s.estado IN ('certificada', 'rechazada') AND s.entregada_al_dueno_en IS NULL))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) TO arrancar_app;
