-- CU-8, respuesta del 2026-12-21 a los hallazgos (decisión 3): el método de costeo que el ciclo copia de la configuración
-- (`coproducto_aparte`, `subproducto_aparte`, `sin_produccion_esperada`) se fija una sola vez, de las tres vacías a las tres
-- llenas, y no vuelve a cambiar ni a quedar vacío, para ningún rol (NIIF para las Pymes 10.7 y 13.10). Los rellenos de las
-- migraciones 0039 y 0049 van de vacío a lleno y no se ven afectados. El dominio ya lo impide: si la base lo rechaza es un fallo.
CREATE OR REPLACE FUNCTION cultivos.proteger_configuracion_del_ciclo() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.coproducto_aparte IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.coproducto_aparte IS DISTINCT FROM OLD.coproducto_aparte
     OR NEW.subproducto_aparte IS DISTINCT FROM OLD.subproducto_aparte
     OR NEW.sin_produccion_esperada IS DISTINCT FROM OLD.sin_produccion_esperada THEN
    RAISE EXCEPTION 'La configuración de cosechas copiada en el ciclo no se puede cambiar una vez fijada.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "ciclos_configuracion_de_cosechas_fija"
  BEFORE UPDATE OF coproducto_aparte, subproducto_aparte, sin_produccion_esperada ON "cultivos"."ciclos"
  FOR EACH ROW EXECUTE FUNCTION cultivos.proteger_configuracion_del_ciclo();
