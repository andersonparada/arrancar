-- VCJ-9: una certificación transcrita se descarta solo cuando su venta formal ya está anulada; descartada, no cambia más.
CREATE FUNCTION cuentas_por_cobrar.descartar_certificacion_fel() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  -- La generada no tiene valor todavía en un disparador `before`: se deja fuera de la comparación.
  sellos text[] := array['descartada_en', 'actualizado_en', 'actualizado_por', 'fecha_de_anulacion_sat'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF new.descartada_en IS NOT NULL THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
    RETURN new;
  END IF;
  IF old.descartada_en IS NOT NULL THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.descartada_en IS NULL THEN RETURN new; END IF;
  -- Falla cerrado: si quien descarta no ve la venta (RLS por caja), tampoco puede descartar.
  IF usuario IS NULL
     OR old.medio <> 'transcripcion' OR old.origen <> 'venta_formal' OR old.estado_sat <> 'vigente'
     OR (to_jsonb(new) - sellos) IS DISTINCT FROM (to_jsonb(old) - sellos)
     OR NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.ventas v
                    WHERE v.certificacion_id = old.id AND v.empresa_id = old.empresa_id
                      AND v.clase = 'formal' AND v.estado = 'anulada') THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  new.descartada_en := now();
  new.actualizado_en := now();
  new.actualizado_por := usuario;
  RETURN new;
END $$;--> statement-breakpoint
CREATE TRIGGER descartar_certificacion_fel BEFORE INSERT OR UPDATE ON cuentas_por_cobrar.certificaciones_fel
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.descartar_certificacion_fel();--> statement-breakpoint

-- Una venta anulada no revive: su factura pudo registrarse de nuevo.
CREATE FUNCTION cuentas_por_cobrar.venta_anulada_no_revive() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'Una venta anulada no vuelve a estar vigente.' USING ERRCODE = 'check_violation';
END $$;--> statement-breakpoint
CREATE TRIGGER venta_anulada_no_revive BEFORE UPDATE ON cuentas_por_cobrar.ventas
  FOR EACH ROW WHEN (old.estado = 'anulada' AND new.estado IS DISTINCT FROM old.estado)
  EXECUTE FUNCTION cuentas_por_cobrar.venta_anulada_no_revive();
