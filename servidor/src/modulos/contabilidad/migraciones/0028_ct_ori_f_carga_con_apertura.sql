-- CT-ORI-f, P-2: la carga inicial no se reabre si la contabilidad ya armó su apertura con esos saldos y nadie la canceló
-- (`docs/modulos/diseno-contabilidad.md`, «CT-ORI-f: diseño de datos»). Con Contabilidad activa, la reapertura cancela la
-- apertura en la misma transacción; apagada, el aviso no le llega y el mayor quedaría distinto de los auxiliares.
--
-- Es diferido: la reapertura guarda la carga antes de avisar, así que se mira al confirmar. No toma candados: quien arma la
-- apertura lee antes la fila de la carga con `for share` o `for update`. Borrar la empresa no lo dispara.
CREATE FUNCTION contabilidad.proteger_carga_con_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM contabilidad.inicios i
      JOIN empresas.cargas_iniciales c ON c.empresa_id = i.empresa_id
     WHERE i.empresa_id = NEW.empresa_id AND i.iniciada_en IS NOT NULL AND c.cerrada_en IS NULL
  ) THEN
    RAISE EXCEPTION 'carga_con_apertura_armada' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_carga_con_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER contabilidad_proteger_carga_con_apertura AFTER UPDATE OF cerrada_en ON empresas.cargas_iniciales
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.cerrada_en IS NOT NULL AND NEW.cerrada_en IS NULL)
  EXECUTE FUNCTION contabilidad.proteger_carga_con_apertura();
