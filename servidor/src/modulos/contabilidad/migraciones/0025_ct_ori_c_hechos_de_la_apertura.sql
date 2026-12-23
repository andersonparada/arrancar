-- CT-ORI-c: no se deshace una baja, una venta, una puesta en uso ni un alta entregada por otro módulo que recogió la
-- apertura (`docs/modulos/diseno-contabilidad.md`, «CT-ORI-c: diseño de datos»): el auxiliar cambiaría y el mayor no.
--
-- Rechaza si el hecho es anterior al inicio, se registró antes de armar la apertura y no tiene partida vigente. La baja,
-- la venta y la puesta en uso, solo si la apertura recogió costo o depreciación acumulada contable del activo. Toma el
-- candado de contabilizar para no deshacer mientras otra transacción arma la apertura. Es inmediato (no diferido): mira la
-- partida antes de que Contabilidad la deshaga. Vale también con Contabilidad apagada.
CREATE FUNCTION contabilidad.exigir_fuera_de_la_apertura(
  la_empresa uuid, la_fecha date, registrado timestamptz, el_modulo text, el_documento uuid, activo_con_costo uuid
) RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
  codigo text := 'movimiento_en_la_apertura';
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('contabilidad.contabilizar:' || la_empresa::text, 0));
  SELECT i.* INTO el_inicio FROM contabilidad.inicios i WHERE i.empresa_id = la_empresa;
  IF NOT FOUND OR el_inicio.iniciada_en IS NULL
     OR la_fecha >= el_inicio.fecha OR registrado >= el_inicio.iniciada_en THEN
    RETURN;
  END IF;
  -- El saldo del activo al corte: el costo que contaba el día anterior al inicio, con la regla de la cuadratura
  -- (`costoSql`, «del_asiento»), o la depreciación contable de sus meses hasta el corte cerrados antes de armar la apertura.
  -- `activo_con_costo` solo es nulo en el alta de origen, que siempre tiene costo.
  IF activo_con_costo IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM activos_fijos.costos c
      LEFT JOIN activos_fijos.mejoras m ON m.id = c.mejora_id
     WHERE c.activo_id = activo_con_costo AND c.empresa_id = la_empresa
       AND CASE WHEN c.mejora_id IS NOT NULL THEN m.fecha
                WHEN c.origen IN ('linea_de_compra', 'manual') THEN (c.creado_en AT TIME ZONE 'America/Guatemala')::date
                ELSE c.fecha END < el_inicio.fecha
       AND (c.estado = 'vigente' OR (c.origen <> 'division'
            AND (c.anulado_en AT TIME ZONE 'America/Guatemala')::date >= el_inicio.fecha))
  ) AND NOT EXISTS (
    SELECT 1 FROM activos_fijos.cuotas q
      JOIN activos_fijos.cierres k ON k.empresa_id = q.empresa_id AND k.periodo = q.periodo
     WHERE q.activo_id = activo_con_costo AND q.empresa_id = la_empresa AND q.libro = 'contable' AND q.vigente
       AND q.monto > 0 AND q.periodo < pg_catalog.date_trunc('month', el_inicio.fecha::timestamp)::date
       AND k.cerrado_en < el_inicio.iniciada_en
  ) THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas p
     WHERE p.empresa_id = la_empresa AND p.origen_documento_id = el_documento
       AND pg_catalog.starts_with(p.origen_modulo, el_modulo || '.')
       AND p.estado = 'contabilizada' AND p.reversa_de_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM contabilidad.partidas r WHERE r.reversa_de_id = p.id AND r.estado <> 'anulada')
  ) THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas a
     WHERE a.empresa_id = la_empresa AND a.tipo = 'apertura' AND a.origen_modulo = 'activos-fijos'
       AND a.estado = 'contabilizada'
  ) THEN
    -- El alta de origen se corrige desde el módulo que registró el activo, y su mensaje lo dice.
    codigo := CASE WHEN activo_con_costo IS NULL THEN 'alta_incluida_en_la_apertura'
                   ELSE 'movimiento_incluido_en_la_apertura' END;
  END IF;
  RAISE EXCEPTION '%', codigo
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(la_fecha, 'DD/MM/YYYY');
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.exigir_fuera_de_la_apertura(uuid, date, timestamptz, text, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
CREATE FUNCTION contabilidad.proteger_baja_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM activos_fijos.activos a WHERE a.id = NEW.activo_id AND a.tipo_de_registro = 'activo') THEN
    RETURN NULL;
  END IF;
  PERFORM contabilidad.exigir_fuera_de_la_apertura(NEW.empresa_id, OLD.fecha,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = NEW.empresa_id
                 AND e.nombre IN ('activos-fijos.activo_dado_de_baja', 'activos-fijos.activo_vendido')
                 AND e.datos ->> 'bajaId' = NEW.id::text LIMIT 1), OLD.creado_en),
    'activos-fijos', NEW.id, NEW.activo_id);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_baja_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_baja_de_la_apertura AFTER UPDATE OF estado ON activos_fijos.bajas
  FOR EACH ROW WHEN (OLD.estado = 'vigente' AND NEW.estado <> 'vigente')
  EXECUTE FUNCTION contabilidad.proteger_baja_de_la_apertura();--> statement-breakpoint
CREATE FUNCTION contabilidad.proteger_uso_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM contabilidad.exigir_fuera_de_la_apertura(NEW.empresa_id, OLD.fecha_de_inicio_de_uso,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = NEW.empresa_id AND e.nombre = 'activos-fijos.activo_puesto_en_uso'
                 AND e.datos ->> 'activoId' = NEW.id::text ORDER BY e.numero DESC LIMIT 1), OLD.creado_en),
    'activos-fijos', NEW.id, NEW.id);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_uso_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_uso_de_la_apertura AFTER UPDATE OF fecha_de_inicio_de_uso ON activos_fijos.activos
  FOR EACH ROW WHEN (OLD.tipo_de_registro = 'activo' AND OLD.fecha_de_inicio_de_uso IS NOT NULL
                     AND NEW.fecha_de_inicio_de_uso IS NULL)
  EXECUTE FUNCTION contabilidad.proteger_uso_de_la_apertura();--> statement-breakpoint
-- El activo que entregó otro módulo se borra después de sus costos: su costo es de la fecha de adquisición. Si lo que se
-- borra es la empresa entera, su fila ya no está y no se protege nada.
CREATE FUNCTION contabilidad.proteger_alta_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.empresas m WHERE m.id = OLD.empresa_id) THEN
    RETURN NULL;
  END IF;
  PERFORM contabilidad.exigir_fuera_de_la_apertura(OLD.empresa_id, OLD.fecha_de_adquisicion,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = OLD.empresa_id AND e.nombre = 'activos-fijos.activo_capitalizado'
                 AND e.datos ->> 'activoId' = OLD.id::text ORDER BY e.numero LIMIT 1), OLD.creado_en),
    OLD.modulo_de_origen, OLD.origen_id, NULL);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_alta_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_alta_de_la_apertura AFTER DELETE ON activos_fijos.activos
  FOR EACH ROW WHEN (OLD.modulo_de_origen IS NOT NULL AND OLD.tipo_de_registro = 'activo')
  EXECUTE FUNCTION contabilidad.proteger_alta_de_la_apertura();