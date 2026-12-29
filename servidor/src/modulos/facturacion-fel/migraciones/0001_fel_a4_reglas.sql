-- Dos resoluciones de la misma clase no rigen a la vez (drizzle-kit no escribe restricciones de exclusión).
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."resoluciones_fiscales" ADD CONSTRAINT "resoluciones_fiscales_sin_traslape" EXCLUDE USING gist ("empresa_id" WITH =, "clase" WITH =, daterange("vigente_desde", "vigente_hasta", '[]') WITH &&);--> statement-breakpoint
-- Una conexión no cambia de certificador ni de uso, y desde que se activa tampoco de NIT: se crea otra.
CREATE FUNCTION "facturacion_fel"."proteger_conexion"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.empresa_id <> OLD.empresa_id OR NEW.certificador <> OLD.certificador OR NEW.uso <> OLD.uso
     OR NEW.es_de_practica <> OLD.es_de_practica THEN
    RAISE EXCEPTION 'La conexión no cambia de certificador ni de uso' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.estado <> 'borrador' AND NEW.nit_del_emisor IS DISTINCT FROM OLD.nit_del_emisor THEN
    RAISE EXCEPTION 'El NIT de una conexión activada no se cambia' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.estado = 'cerrada' AND NEW.estado <> 'cerrada' THEN
    RAISE EXCEPTION 'Una conexión cerrada no se vuelve a abrir' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "conexiones_protegida" BEFORE UPDATE ON "facturacion_fel"."conexiones"
  FOR EACH ROW EXECUTE FUNCTION "facturacion_fel"."proteger_conexion"();--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('facturacion-fel.conexiones', 'Deja quién conectó, activó o cerró la relación con un certificador y quién cambió sus credenciales.'),
  ('facturacion-fel.datos-del-emisor', 'Deja quién cambió lo que sale en las frases de las facturas: resoluciones y marca de práctica.'),
  ('facturacion-fel.solicitudes', 'Deja qué pasó con cada factura que se mandó a certificar o a anular.')
ON CONFLICT DO NOTHING;
