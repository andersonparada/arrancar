-- PRO-1a, PARA REVISION DE SEGURIDAD (H-10): lo publicado de una receta no se cambia ni vuelve a borrador, y sus
-- ingredientes tampoco. Borrar algo publicado se rechaza mientras su padre exista: asi funciona la cascada al eliminar
-- una receta sin usos (el padre ya no esta cuando se borran los hijos).
CREATE FUNCTION produccion.proteger_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.estado = 'publicada' AND (
    TG_OP = 'UPDATE' OR EXISTS (SELECT 1 FROM produccion.recetas r WHERE r.id = OLD.receta_id)
  ) THEN
    RAISE EXCEPTION 'La version publicada de una receta no se cambia' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER versiones_publicadas BEFORE UPDATE OR DELETE ON produccion.versiones
FOR EACH ROW EXECUTE FUNCTION produccion.proteger_version();
--> statement-breakpoint
CREATE FUNCTION produccion.proteger_renglon() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  versiones_del_renglon uuid[];
BEGIN
  versiones_del_renglon := CASE TG_OP
    WHEN 'INSERT' THEN ARRAY[NEW.version_id]
    WHEN 'DELETE' THEN ARRAY[OLD.version_id]
    ELSE ARRAY[OLD.version_id, NEW.version_id]
  END;
  IF EXISTS (
    SELECT 1 FROM produccion.versiones v WHERE v.id = ANY (versiones_del_renglon) AND v.estado = 'publicada'
  ) THEN
    RAISE EXCEPTION 'Los ingredientes de una version publicada no se cambian' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER renglones_publicados BEFORE INSERT OR UPDATE OR DELETE ON produccion.renglones
FOR EACH ROW EXECUTE FUNCTION produccion.proteger_renglon();
--> statement-breakpoint
CREATE FUNCTION produccion.proteger_articulo_de_renglon() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  renglones_afectados uuid[];
BEGIN
  renglones_afectados := CASE TG_OP
    WHEN 'INSERT' THEN ARRAY[NEW.renglon_id]
    WHEN 'DELETE' THEN ARRAY[OLD.renglon_id]
    ELSE ARRAY[OLD.renglon_id, NEW.renglon_id]
  END;
  IF EXISTS (
    SELECT 1 FROM produccion.renglones r JOIN produccion.versiones v ON v.id = r.version_id
     WHERE r.id = ANY (renglones_afectados) AND v.estado = 'publicada'
  ) THEN
    RAISE EXCEPTION 'Los ingredientes de una version publicada no se cambian' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER articulos_de_renglon_publicados BEFORE INSERT OR UPDATE OR DELETE ON produccion.articulos_de_renglon
FOR EACH ROW EXECUTE FUNCTION produccion.proteger_articulo_de_renglon();
