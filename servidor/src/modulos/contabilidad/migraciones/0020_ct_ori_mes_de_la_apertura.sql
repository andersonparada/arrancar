-- CT-ORI: un mes de depreciación que recogió la apertura no se reabre (`docs/modulos/diseno-contabilidad.md`, «CT-ORI:
-- diseño de datos»): si se reabriera y se volviera a cerrar, la depreciación acumulada quedaría duplicada.
--
-- Se rechaza el mes que terminó antes del inicio, se cerró antes de armar la apertura y no tiene partida vigente. Es
-- inmediato (no diferido): mira la partida antes de que Contabilidad la deshaga. Toma el candado de contabilizar para no
-- reabrir mientras otra transacción arma la apertura. Vale también con Contabilidad apagada.
CREATE FUNCTION contabilidad.proteger_mes_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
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
  RAISE EXCEPTION 'mes_en_la_apertura'
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_mes_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_mes_de_la_apertura AFTER UPDATE OF estado ON activos_fijos.cierres
  FOR EACH ROW WHEN (OLD.estado = 'cerrado' AND NEW.estado = 'reabierto')
  EXECUTE FUNCTION contabilidad.proteger_mes_de_la_apertura();
