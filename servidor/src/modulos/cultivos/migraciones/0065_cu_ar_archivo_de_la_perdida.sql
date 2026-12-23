-- CU-AR: el acta de una pérdida es un documento del core de este recurso (S-9 b). Sin esto se podría colgar de la
-- pérdida el archivo de otro módulo, que se serviría con el permiso de ver pérdidas.
CREATE FUNCTION "cultivos"."exigir_acta_de_perdida"() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM core.archivos AS a
    WHERE a.id = NEW.archivo_id AND a.empresa_id = NEW.empresa_id AND a.recurso_dueno = 'cultivos.perdidas'
  ) THEN
    RAISE EXCEPTION 'El archivo no es un acta de pérdida de esta empresa.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "perdidas_exigen_su_acta" BEFORE INSERT OR UPDATE OF "archivo_id" ON "cultivos"."perdidas"
FOR EACH ROW WHEN (NEW.archivo_id IS NOT NULL) EXECUTE FUNCTION "cultivos"."exigir_acta_de_perdida"();
