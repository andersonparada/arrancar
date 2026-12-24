-- CT-ORI-h: no se elimina una compra que recogió la apertura (`docs/modulos/diseno-contabilidad.md`, «CT-ORI-h: diseño»,
-- §7): la apertura la seguiría mostrando y ya no habría documento que anular.
--
-- Rechaza si la apertura está armada, la fecha de efecto (la mayor entre la emisión y el inicio de la empresa) es anterior
-- al inicio contable y la compra se registró antes de armar. Si se borra la empresa o la cuenta entera no protege nada, y
-- se mira antes de tomar el candado: el orden de las cascadas no se conoce. Vale también con Contabilidad apagada.
CREATE FUNCTION contabilidad.proteger_compra_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
  inicio_de_la_empresa date;
  registrado timestamptz;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.empresas e JOIN core.cuentas c ON c.id = e.cuenta_id
                  WHERE e.id = OLD.empresa_id) THEN
    RETURN NULL;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('contabilidad.contabilizar:' || OLD.empresa_id::text, 0));
  SELECT i.* INTO el_inicio FROM contabilidad.inicios i WHERE i.empresa_id = OLD.empresa_id;
  IF NOT FOUND OR el_inicio.iniciada_en IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT c.fecha_de_inicio INTO inicio_de_la_empresa FROM empresas.cargas_iniciales c
   WHERE c.empresa_id = OLD.empresa_id;
  IF greatest(OLD.fecha_emision, inicio_de_la_empresa) >= el_inicio.fecha THEN
    RETURN NULL;
  END IF;
  -- Cuándo se registró: la de su evento. Si Contabilidad ya la procesó viendo esta apertura armada, se registró después.
  SELECT CASE WHEN h.apertura_vista = el_inicio.iniciada_en THEN el_inicio.iniciada_en ELSE e.ocurrido_en END
    INTO registrado
    FROM core.registro_de_eventos e
    LEFT JOIN contabilidad.hechos h ON h.empresa_id = e.empresa_id AND h.evento_id = e.id
   WHERE e.empresa_id = OLD.empresa_id AND e.nombre = 'libro-de-compras.documento_registrado'
     AND e.datos ->> 'documentoId' = OLD.id::text
   ORDER BY e.numero LIMIT 1;
  IF coalesce(registrado, OLD.creado_en) >= el_inicio.iniciada_en THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'compra_incluida_en_la_apertura' USING ERRCODE = 'AR011';
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_compra_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_compra_de_la_apertura AFTER DELETE ON libro_de_compras.documentos
  FOR EACH ROW EXECUTE FUNCTION contabilidad.proteger_compra_de_la_apertura();
