-- CT-ORI-b: desde que la apertura de Activos fijos trae el auxiliar completo, el mensaje puede afirmar que el mes está
-- incluido. Lo que se bloquea no cambia (ver la 0020); el disparador no se vuelve a crear y `CREATE OR REPLACE` conserva
-- el dueño de la función y que nadie más la pueda ejecutar.
CREATE OR REPLACE FUNCTION contabilidad.proteger_mes_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
  codigo text := 'mes_en_la_apertura';
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('contabilidad.contabilizar:' || NEW.empresa_id::text, 0));
  SELECT i.* INTO el_inicio FROM contabilidad.inicios i WHERE i.empresa_id = NEW.empresa_id;
  IF NOT FOUND OR el_inicio.iniciada_en IS NULL
     OR (NEW.periodo + interval '1 month')::date > el_inicio.fecha
     OR OLD.cerrado_en >= el_inicio.iniciada_en THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM core.registro_de_eventos e
      JOIN contabilidad.partidas p ON p.hecho_evento_id = e.id AND p.empresa_id = e.empresa_id
     WHERE e.empresa_id = NEW.empresa_id AND e.nombre = 'activos-fijos.depreciacion_cerrada'
       AND e.datos ->> 'periodo' = pg_catalog.to_char(NEW.periodo, 'YYYY-MM-DD')
       AND p.estado = 'contabilizada' AND p.reversa_de_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM contabilidad.partidas r WHERE r.reversa_de_id = p.id AND r.estado <> 'anulada')
  ) THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas a
     WHERE a.empresa_id = NEW.empresa_id AND a.tipo = 'apertura' AND a.origen_modulo = 'activos-fijos'
       AND a.estado = 'contabilizada'
  ) THEN
    codigo := 'mes_incluido_en_la_apertura';
  END IF;
  RAISE EXCEPTION '%', codigo
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
END $$;