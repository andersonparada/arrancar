-- CT-ORI: protección del origen contable (`docs/modulos/diseno-contabilidad.md`, «CT-ORI: diseño de datos»).
--
-- Con Cultivos apagado el mediador no entrega sus vetos: estos disparadores impiden en la base que se anule o cambie un
-- documento del Libro de compras o un movimiento de Bancos con un costo asignado vigente, y que se reabra un mes de
-- Activos fijos con cargos vigentes. Eliminar ya lo impiden las llaves foráneas. Las funciones corren como el dueño
-- (quien cambia el origen puede no ver la localidad del ciclo), con `search_path` vacío y sin `execute` para `public`;
-- la empresa sale de la fila que cambia. El error `AR011` lleva solo su código y, en los meses, `mm/aaaa`.
--
-- El de los movimientos no se activa por la referencia del banco (se registra después y no toca dinero, fecha ni costo) ni
-- por la conciliación: con Cultivos activo, lo demás ya lo veta antes el mediador en los casos de uso que avisan.
--
-- El de los cargos es diferido: Activos fijos reabre el mes antes de que Cultivos anule sus cargos (`anular_cargos`), en la
-- misma transacción. Ninguno se dispara con `delete`, para no detener el borrado en cascada de una empresa.
CREATE FUNCTION cultivos.proteger_documento_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'documento_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.proteger_documento_con_asignaciones() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER cultivos_proteger_documento AFTER UPDATE OF estado ON libro_de_compras.documentos
  FOR EACH ROW WHEN (OLD.estado = 'vigente' AND NEW.estado <> 'vigente')
  EXECUTE FUNCTION cultivos.proteger_documento_con_asignaciones();--> statement-breakpoint
CREATE FUNCTION cultivos.proteger_linea_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('cultivos.asignaciones:linea_de_compra:' || NEW.id::text, 0));
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.documento_id AND a.linea_de_documento_id = NEW.id
                AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'linea_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.proteger_linea_con_asignaciones() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER cultivos_proteger_linea AFTER UPDATE OF es_inventario ON libro_de_compras.lineas_de_documento
  FOR EACH ROW WHEN (NEW.es_inventario AND NOT OLD.es_inventario)
  EXECUTE FUNCTION cultivos.proteger_linea_con_asignaciones();--> statement-breakpoint
CREATE FUNCTION cultivos.proteger_movimiento_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.movimiento_bancario_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'movimiento_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.proteger_movimiento_con_asignaciones() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER cultivos_proteger_movimiento AFTER UPDATE ON bancos.movimientos
  FOR EACH ROW
  WHEN ((to_jsonb(OLD.*) - '{referencia,conciliacion_id,actualizado_en,actualizado_por}'::text[])
        IS DISTINCT FROM (to_jsonb(NEW.*) - '{referencia,conciliacion_id,actualizado_en,actualizado_por}'::text[]))
  EXECUTE FUNCTION cultivos.proteger_movimiento_con_asignaciones();--> statement-breakpoint
CREATE FUNCTION cultivos.proteger_mes_con_cargos() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'cultivos.cargos-del-mes:' || NEW.empresa_id::text || ':' || pg_catalog.to_char(NEW.periodo, 'YYYY-MM-DD'), 0));
  IF EXISTS (SELECT 1 FROM cultivos.cargos_por_depreciacion c
              WHERE c.empresa_id = NEW.empresa_id AND c.mes = NEW.periodo AND c.estado = 'vigente') THEN
    RAISE EXCEPTION 'mes_con_cargos_de_depreciacion_de_cultivos'
      USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.proteger_mes_con_cargos() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER cultivos_proteger_mes_con_cargos AFTER UPDATE OF estado ON activos_fijos.cierres
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado = 'cerrado' AND NEW.estado = 'reabierto')
  EXECUTE FUNCTION cultivos.proteger_mes_con_cargos();
