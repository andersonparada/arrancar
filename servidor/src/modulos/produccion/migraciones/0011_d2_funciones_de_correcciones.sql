-- D2: la corrección de peso de un lote también cambia el costo de lo que ya consumió otro lote.
CREATE OR REPLACE FUNCTION produccion.diferencia_por_registrar(movimiento uuid, documento_de_costo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  registrado AS (
    SELECT coalesce(sum(x.monto), 0) AS monto
      FROM produccion.diferencias_de_costo x JOIN empresa e ON x.empresa_id = e.id
     WHERE x.movimiento_id = movimiento AND x.documento_de_costo_id IS NOT DISTINCT FROM documento_de_costo
  )
  SELECT CASE WHEN documento_de_costo IS NULL THEN
      coalesce((SELECT -m.costo_total - c.costo - r.monto
                  FROM produccion.consumos_de_orden c
                  JOIN inventarios.movimientos m ON m.id = c.movimiento_id AND m.empresa_id = c.empresa_id
                 WHERE c.movimiento_id = movimiento AND c.empresa_id = e.id AND m.vigente), 0)
    ELSE
      coalesce((SELECT sum(p.monto)
                  FROM inventarios.repartos_por_salida p
                  JOIN inventarios.documentos d ON d.id = p.documento_id AND d.empresa_id = p.empresa_id
                 WHERE p.documento_id = documento_de_costo AND p.movimiento_de_salida_id = movimiento
                   AND p.empresa_id = e.id AND d.estado = 'vigente'
                   AND d.clase IN ('costo_adicional', 'rebaja_de_costo', 'correccion_de_produccion')), 0) - r.monto
    END
    FROM empresa e CROSS JOIN registrado r
$$;--> statement-breakpoint
--> statement-breakpoint
-- Lo aprobado no se reescribe: de «pedida» sale una vez y de «aprobada» solo a «anulada» (al anular el lote).
CREATE FUNCTION produccion.exigir_transicion_de_correccion() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.estado IN ('rechazada', 'anulada') THEN
    RAISE EXCEPTION 'una corrección resuelta no cambia';
  END IF;
  IF OLD.estado = 'aprobada' AND (NEW.estado <> 'anulada'
     OR ROW(NEW.boleta_archivo_id, NEW.boleta_era_obligatoria, NEW.fecha_de_aplicacion, NEW.documento_de_inventario_id,
            NEW.resuelta_por, NEW.resuelta_en, NEW.motivo_de_resolucion, NEW.aprobada_por_el_dueno, NEW.autoaprobada,
            NEW.avisos, NEW.confirmaciones)
        IS DISTINCT FROM
        ROW(OLD.boleta_archivo_id, OLD.boleta_era_obligatoria, OLD.fecha_de_aplicacion, OLD.documento_de_inventario_id,
            OLD.resuelta_por, OLD.resuelta_en, OLD.motivo_de_resolucion, OLD.aprobada_por_el_dueno, OLD.autoaprobada,
            OLD.avisos, OLD.confirmaciones)) THEN
    RAISE EXCEPTION 'una corrección aprobada solo se puede anular';
  END IF;
  RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER correcciones_de_peso_transicion BEFORE UPDATE ON produccion.correcciones_de_peso
FOR EACH ROW EXECUTE FUNCTION produccion.exigir_transicion_de_correccion();--> statement-breakpoint
-- Los costos de una corrección aprobada o resuelta tampoco cambian.
CREATE FUNCTION produccion.exigir_correccion_pendiente() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (SELECT c.estado FROM produccion.correcciones_de_peso c WHERE c.id = NEW.correccion_id) <> 'pedida' THEN
    RAISE EXCEPTION 'los productos de una corrección resuelta no cambian';
  END IF;
  RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER productos_de_correccion_solo_pendiente BEFORE INSERT OR UPDATE ON produccion.productos_de_correccion
FOR EACH ROW EXECUTE FUNCTION produccion.exigir_correccion_pendiente();
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('produccion.correcciones-de-peso', 'Quién pidió y quién aprobó cambiar el peso de un lote')
ON CONFLICT ("recurso") DO NOTHING;
