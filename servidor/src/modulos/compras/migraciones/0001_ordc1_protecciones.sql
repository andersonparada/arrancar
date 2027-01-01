-- ORD-C1: lo que drizzle-kit no sabe escribir.
-- 1) Una orden nace en borrador y sin número; lo numerado no se elimina, y fuera del borrador sus datos solo cambian
--    subiendo la versión. Un borrado que llega en cascada (profundidad mayor que 1) es el de la empresa entera y pasa.
CREATE FUNCTION "compras"."proteger_orden"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'borrador' OR NEW.version <> 1 OR NEW.numero IS NOT NULL THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF (OLD.estado <> 'borrador' OR OLD.numero IS NOT NULL) AND pg_trigger_depth() = 1 THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.estado IN ('cerrada', 'anulada')
    OR NEW.empresa_id <> OLD.empresa_id
    OR (NEW.estado = 'borrador' AND OLD.estado NOT IN ('borrador', 'por_autorizar'))
    OR NEW.version NOT IN (OLD.version, OLD.version + 1)
    OR (OLD.numero IS NOT NULL AND (NEW.numero, NEW.anio_de_numero, NEW.enviada_en)
      IS DISTINCT FROM (OLD.numero, OLD.anio_de_numero, OLD.enviada_en))
    OR (OLD.estado <> 'borrador' AND NEW.version = OLD.version AND
      (NEW.proveedor_id, NEW.cuenta_id, NEW.fecha, NEW.fecha_esperada, NEW.localidad_id, NEW.departamento_id, NEW.moneda,
        NEW.tipo_de_cambio_pactado, NEW.tipo_de_cambio_oficial, NEW.total_con_iva, NEW.total_en_quetzales,
        NEW.condiciones, NEW.observaciones)
      IS DISTINCT FROM
      (OLD.proveedor_id, OLD.cuenta_id, OLD.fecha, OLD.fecha_esperada, OLD.localidad_id, OLD.departamento_id, OLD.moneda,
        OLD.tipo_de_cambio_pactado, OLD.tipo_de_cambio_oficial, OLD.total_con_iva, OLD.total_en_quetzales,
        OLD.condiciones, OLD.observaciones))
  THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "ordenes_protegidas" BEFORE INSERT OR UPDATE OR DELETE ON "compras"."ordenes"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_orden"();--> statement-breakpoint

-- 2) Las líneas solo se ponen y se quitan en borrador, o en una orden vigente cuya versión actual todavía no tiene su
--    copia (el camino de una versión nueva). Ya vigente, sin versión nueva, solo se marca lo que ya no se espera.
CREATE FUNCTION "compras"."proteger_linea"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  la_orden uuid;
  el_estado text;
  la_version smallint;
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  la_orden := CASE WHEN TG_OP = 'DELETE' THEN OLD.orden_id ELSE NEW.orden_id END;
  SELECT o.estado, o.version INTO el_estado, la_version FROM compras.ordenes o WHERE o.id = la_orden FOR SHARE;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.orden_id <> OLD.orden_id OR el_estado NOT IN ('borrador', 'vigente') THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND el_estado = 'vigente'
    AND (to_jsonb(NEW) - ARRAY['cantidad_cerrada', 'motivo_de_cierre', 'actualizado_en', 'actualizado_por'])
      = (to_jsonb(OLD) - ARRAY['cantidad_cerrada', 'motivo_de_cierre', 'actualizado_en', 'actualizado_por']) THEN
    RETURN NEW;
  END IF;
  IF el_estado = 'borrador' OR (el_estado = 'vigente' AND NOT EXISTS (
    SELECT 1 FROM compras.versiones_de_ordenes v WHERE v.orden_id = la_orden AND v.version = la_version
  )) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "lineas_de_ordenes_protegidas" BEFORE INSERT OR UPDATE OR DELETE ON "compras"."lineas_de_ordenes"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_linea"();--> statement-breakpoint

-- 3) La copia es de la versión que la orden tiene, ya fuera del borrador.
CREATE FUNCTION "compras"."proteger_version"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM compras.ordenes o WHERE o.id = NEW.orden_id AND o.version = NEW.version AND o.estado <> 'borrador'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "versiones_de_su_orden" BEFORE INSERT ON "compras"."versiones_de_ordenes"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_version"();--> statement-breakpoint

-- 4) Si la empresa de la transacción usa localidades, las vea o no el usuario: solo responde sí o no.
CREATE FUNCTION "compras"."la_empresa_usa_localidades"() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM empresas.localidades l
    WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND l.activo
  )
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."la_empresa_usa_localidades"() FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."la_empresa_usa_localidades"() TO arrancar_app;--> statement-breakpoint

-- 5) Las órdenes sin terminar de una cuenta, para no apagar el módulo que las resuelve: solo cuenta.
CREATE FUNCTION "compras"."ordenes_abiertas_de_la_cuenta"(la_cuenta uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*)::integer FROM compras.ordenes o
  WHERE o.cuenta_id = la_cuenta AND o.estado IN ('por_autorizar', 'vigente')
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."ordenes_abiertas_de_la_cuenta"(uuid) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."ordenes_abiertas_de_la_cuenta"(uuid) TO arrancar_app;
