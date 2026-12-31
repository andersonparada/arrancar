-- PRO-8a: lo que dio cada lote ya hecho (también los anulados) queda en `productos_de_orden`, como lo escribirá la
-- aplicación desde ahora: un solo producto, todo el costo y la entrada de su kardex. Sin precio ni peso de reparto.
INSERT INTO produccion.productos_de_orden (
  empresa_id, orden_id, orden, articulo_id, unidad_id, clase, cantidad_buena, cantidad_danada, costo, lote_id, vence_el,
  movimiento_id, creado_en, actualizado_en, creado_por, actualizado_por
)
SELECT o.empresa_id, o.id, 1, r.articulo_id, v.unidad_id, 'principal', o.cantidad_producida, o.cantidad_danada,
       o.costo_total, o.lote_id, o.vence_el, e.id, o.creado_en, o.creado_en, o.creado_por, o.creado_por
  FROM produccion.ordenes o
  JOIN produccion.versiones v ON v.id = o.version_id
  JOIN produccion.recetas r ON r.id = v.receta_id
  JOIN LATERAL (
    SELECT m.id FROM inventarios.movimientos m
     WHERE m.documento_id = o.documento_de_entrada_id AND m.articulo_id = r.articulo_id AND m.tipo = 'entrada'
     ORDER BY m.vigente DESC, m.creado_en, m.id LIMIT 1
  ) e ON true
 WHERE NOT EXISTS (SELECT 1 FROM produccion.productos_de_orden p WHERE p.orden_id = o.id);
--> statement-breakpoint
-- Lo publicado de una receta no se cambia: tampoco lo que dice que sale de ella. Borrar algo publicado se rechaza
-- mientras su versión exista: así funciona la cascada al eliminar una receta sin usos.
CREATE FUNCTION produccion.proteger_producto_de_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  versiones_afectadas uuid[];
BEGIN
  versiones_afectadas := CASE TG_OP
    WHEN 'INSERT' THEN ARRAY[NEW.version_id]
    WHEN 'DELETE' THEN ARRAY[OLD.version_id]
    ELSE ARRAY[OLD.version_id, NEW.version_id]
  END;
  IF EXISTS (
    SELECT 1 FROM produccion.versiones v WHERE v.id = ANY (versiones_afectadas) AND v.estado = 'publicada'
  ) THEN
    RAISE EXCEPTION 'Los productos de una version publicada no se cambian' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER productos_de_version_publicados BEFORE INSERT OR UPDATE OR DELETE ON produccion.productos_de_version
FOR EACH ROW EXECUTE FUNCTION produccion.proteger_producto_de_version();
