-- PRES-A2: lo que drizzle-kit no sabe escribir.
-- 1) Un solo presupuesto principal en cada mes entre los aprobados y los cerrados.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "presupuestos"."presupuestos" ADD CONSTRAINT "presupuestos_principal_sin_traslape" EXCLUDE USING gist (
  "empresa_id" WITH =,
  daterange("mes_inicial", ("mes_inicial" + make_interval(months => "meses"))::date) WITH &&
) WHERE ("es_principal" AND "estado" <> 'borrador');--> statement-breakpoint

-- 2) Nada nace aprobado, y lo aprobado no se reescribe, no vuelve a borrador ni se elimina. Un borrado que llega en
--    cascada (profundidad mayor que 1) es el de la empresa entera y pasa.
CREATE FUNCTION "presupuestos"."proteger_presupuesto"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'borrador' THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'presupuesto_no_editable';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado <> 'borrador' AND pg_trigger_depth() = 1 THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'presupuesto_no_editable';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.estado <> 'borrador' AND (
    NEW.estado = 'borrador'
    OR (OLD.estado = 'cerrado' AND NEW.estado <> 'cerrado')
    OR (NEW.empresa_id, NEW.nombre, NEW.mes_inicial, NEW.meses, NEW.fuente_del_real, NEW.aprobado_por, NEW.aprobado_en)
      IS DISTINCT FROM
      (OLD.empresa_id, OLD.nombre, OLD.mes_inicial, OLD.meses, OLD.fuente_del_real, OLD.aprobado_por, OLD.aprobado_en)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'presupuesto_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "presupuestos_protegidos" BEFORE INSERT OR UPDATE OR DELETE ON "presupuestos"."presupuestos"
FOR EACH ROW EXECUTE FUNCTION "presupuestos"."proteger_presupuesto"();--> statement-breakpoint

-- 3) Los renglones solo se agregan, cambian o quitan con su presupuesto en borrador. El candado compartido impide que
--    se apruebe a media escritura.
CREATE FUNCTION "presupuestos"."proteger_renglon"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  del_renglon uuid[];
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    del_renglon := ARRAY[NEW.presupuesto_id];
  ELSIF TG_OP = 'DELETE' THEN
    del_renglon := ARRAY[OLD.presupuesto_id];
  ELSE
    del_renglon := ARRAY[OLD.presupuesto_id, NEW.presupuesto_id];
  END IF;
  PERFORM 1 FROM presupuestos.presupuestos p WHERE p.id = ANY (del_renglon) FOR SHARE;
  IF EXISTS (SELECT 1 FROM presupuestos.presupuestos p WHERE p.id = ANY (del_renglon) AND p.estado <> 'borrador') THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'presupuesto_no_editable';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "renglones_solo_en_borrador" BEFORE INSERT OR UPDATE OR DELETE ON "presupuestos"."renglones"
FOR EACH ROW EXECUTE FUNCTION "presupuestos"."proteger_renglon"();--> statement-breakpoint

-- 4) Solo lo aprobado se amplía, se reduce o se traslada.
CREATE FUNCTION "presupuestos"."proteger_cambio"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM presupuestos.renglones r
    JOIN presupuestos.presupuestos p ON p.id = r.presupuesto_id
    WHERE r.id = NEW.renglon_id AND p.estado = 'aprobado'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'cambio_sin_aprobar';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "cambios_solo_en_aprobados" BEFORE INSERT ON "presupuestos"."cambios"
FOR EACH ROW EXECUTE FUNCTION "presupuestos"."proteger_cambio"();--> statement-breakpoint

-- 5) La configuración auditada de Presupuestos no se depura.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('presupuestos.configuracion', 'Decisiones sobre los controles del presupuesto')
ON CONFLICT DO NOTHING;
