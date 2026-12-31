-- ORD-C4: lo que drizzle-kit no sabe escribir. Todo lo que cambia el cotejo de una factura toma primero la fila de la
-- factura en el Libro y al final la de la orden.
-- 1) Corregir una orden vuelve a escribir sus líneas con el mismo id: la llave de lo facturado se revisa al confirmar.
ALTER TABLE "compras"."facturas_de_ordenes"
  ALTER CONSTRAINT "facturas_de_ordenes_linea_fk" DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint

-- 2) Última barrera de una liga: documento vigente, orden en firme del mismo proveedor y nunca más que la línea del
--    Libro, sumando las órdenes que el usuario no ve. Lo que ya se guardó solo se suelta.
CREATE FUNCTION "compras"."proteger_factura_de_orden"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  la_linea record;
  lo_ligado record;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NOT OLD.vigente THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
    END IF;
    RETURN NEW;
  END IF;
  SELECT d.total AS total_del_documento, l.total, l.total - l.iva + l.iva_no_acreditable AS costo, d.proveedor_id
    INTO la_linea
    FROM libro_de_compras.lineas_de_documento l
    JOIN libro_de_compras.documentos d ON d.id = l.documento_id AND d.empresa_id = l.empresa_id
    WHERE l.id = NEW.linea_de_documento_id AND l.documento_id = NEW.documento_de_compra_id
      AND l.empresa_id = NEW.empresa_id AND d.estado = 'vigente'
    FOR UPDATE OF d;
  IF NOT FOUND OR NOT NEW.vigente OR NOT EXISTS (
    SELECT 1 FROM compras.ordenes o
    JOIN compras.lineas_de_ordenes lo ON lo.orden_id = o.id AND lo.id = NEW.linea_de_orden_id
    WHERE o.id = NEW.orden_id AND o.empresa_id = NEW.empresa_id AND o.estado IN ('vigente', 'cerrada')
      AND o.proveedor_id = la_linea.proveedor_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  SELECT coalesce(sum(f.total), 0) AS total, coalesce(sum(f.costo), 0) AS costo INTO lo_ligado
    FROM compras.facturas_de_ordenes f
    WHERE f.linea_de_documento_id = NEW.linea_de_documento_id AND f.vigente;
  IF lo_ligado.total + NEW.total > la_linea.total OR lo_ligado.costo + NEW.costo > la_linea.costo + 0.01 THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."proteger_factura_de_orden"() FROM public;--> statement-breakpoint
CREATE TRIGGER "facturas_de_ordenes_protegidas" BEFORE INSERT OR UPDATE ON "compras"."facturas_de_ordenes"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_factura_de_orden"();--> statement-breakpoint

-- 3) Con algo recibido o facturado no se anula la orden.
CREATE OR REPLACE FUNCTION "compras"."proteger_anulacion_con_recibos"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM compras.recepciones r WHERE r.orden_id = NEW.id AND r.estado = 'vigente')
    OR EXISTS (SELECT 1 FROM compras.facturas_de_ordenes f
      JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
      WHERE f.orden_id = NEW.id AND f.vigente) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

-- 4) Lo ya ligado de cada línea del Libro, en todas las órdenes de la empresa: solo sumas.
CREATE FUNCTION "compras"."ligado_de_lineas_de_compra"(las_lineas uuid[])
RETURNS TABLE (linea_id uuid, total numeric, costo numeric, total_en_moneda numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF cardinality(las_lineas) > 2000 THEN
    RAISE EXCEPTION 'demasiadas líneas';
  END IF;
  RETURN QUERY
    SELECT f.linea_de_documento_id, sum(f.total), sum(f.costo), coalesce(sum(f.total_en_moneda), 0)
    FROM compras.facturas_de_ordenes f
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.linea_de_documento_id = ANY (las_lineas) AND f.vigente
      AND f.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    GROUP BY f.linea_de_documento_id;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."ligado_de_lineas_de_compra"(uuid[]) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."ligado_de_lineas_de_compra"(uuid[]) TO arrancar_app;--> statement-breakpoint

-- 5) La factura se anula: se sueltan sus ligas, también las de órdenes que quien anula no ve. Solo dice cuántas.
CREATE FUNCTION "compras"."soltar_ligas_del_documento"(el_documento uuid, el_motivo text) RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  el_usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  cuantas integer;
BEGIN
  PERFORM 1 FROM compras.ordenes o WHERE o.empresa_id = la_empresa AND o.id IN (
    SELECT f.orden_id FROM compras.facturas_de_ordenes f
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa
  ) ORDER BY o.id FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM compras.facturas_de_ordenes f
    JOIN inventarios.facturas_de_entradas e ON e.id = f.factura_de_entrada_id AND e.estado = 'vigente'
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  UPDATE compras.ordenes o SET revision = o.revision + 1 WHERE o.estado = 'vigente' AND o.empresa_id = la_empresa
    AND o.id IN (SELECT f.orden_id FROM compras.facturas_de_ordenes f
      WHERE f.documento_de_compra_id = el_documento AND f.vigente);
  UPDATE compras.excepciones x SET vigente = false
    WHERE x.documento_de_compra_id = el_documento AND x.vigente AND x.empresa_id = la_empresa;
  UPDATE compras.facturas_de_ordenes f
    SET vigente = false, soltada_por = el_usuario, soltada_en = now(), motivo_de_soltar = el_motivo,
      actualizado_en = now(), actualizado_por = el_usuario
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa;
  GET DIAGNOSTICS cuantas = ROW_COUNT;
  RETURN cuantas;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."soltar_ligas_del_documento"(uuid, text) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."soltar_ligas_del_documento"(uuid, text) TO arrancar_app;--> statement-breakpoint

-- 6) Si un documento tuvo alguna liga, para no eliminarlo: solo cuenta.
CREATE FUNCTION "compras"."ligas_del_documento"(el_documento uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*)::integer FROM compras.facturas_de_ordenes f
  WHERE f.documento_de_compra_id = el_documento
    AND f.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."ligas_del_documento"(uuid) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."ligas_del_documento"(uuid) TO arrancar_app;--> statement-breakpoint

-- 7) Lo que se recibió directo de la factura en «Por recibir» (no por un recibo de la orden) cuenta para la línea de la
--    orden si la línea de la factura se ligó a una sola. En otra unidad que no sea la pedida ni la base no se convierte.
CREATE FUNCTION "compras"."recibido_directo_de_las_ordenes"(las_ordenes uuid[])
RETURNS TABLE (linea_id uuid, cantidad numeric, sin_convertir boolean, por_repartir boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH ligadas AS (
    SELECT f.linea_de_documento_id AS linea_de_documento, count(DISTINCT f.linea_de_orden_id) AS destinos
    FROM compras.facturas_de_ordenes f
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.vigente AND f.signo = 1 AND f.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    GROUP BY f.linea_de_documento_id
  ), directas AS (
    SELECT DISTINCT f.linea_de_orden_id AS linea, g.destinos, m.id,
      CASE WHEN m.unidad_escrita_id = l.unidad_id THEN m.cantidad_escrita
        WHEN l.unidad_id IS NULL OR l.unidad_id = a.unidad_base_id THEN m.cantidad END AS cantidad
    FROM compras.lineas_de_ordenes l
    JOIN compras.facturas_de_ordenes f ON f.linea_de_orden_id = l.id AND f.vigente AND f.signo = 1
    JOIN ligadas g ON g.linea_de_documento = f.linea_de_documento_id
    JOIN inventarios.movimientos m ON m.linea_de_documento_de_compra_id = f.linea_de_documento_id AND m.vigente
      AND m.tipo = 'entrada' AND m.empresa_id = f.empresa_id
    JOIN inventarios.documentos i ON i.id = m.documento_id AND i.estado = 'vigente' AND i.clase = 'recepcion_de_compra'
    JOIN inventarios.articulos a ON a.id = m.articulo_id AND a.id = l.articulo_id
    WHERE l.orden_id = ANY (las_ordenes)
  )
  SELECT linea, coalesce(sum(cantidad) FILTER (WHERE destinos = 1), 0),
    bool_or(destinos = 1 AND cantidad IS NULL), bool_or(destinos > 1)
  FROM directas GROUP BY linea
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."recibido_directo_de_las_ordenes"(uuid[]) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."recibido_directo_de_las_ordenes"(uuid[]) TO arrancar_app;--> statement-breakpoint

-- 8) Las cifras para cotejar las órdenes que tocan esos documentos, con todas sus facturas, las vea o no el usuario. Solo
--    cantidades y montos por línea: ni número, ni localidad, ni producto, ni personas.
CREATE FUNCTION "compras"."cifras_para_cotejar"(los_documentos uuid[])
RETURNS TABLE (
  orden_id uuid, linea_id uuid, moneda text, tipo_oficial numeric, pedida numeric, pactado numeric,
  recibida numeric, facturada numeric, total numeric, devuelta_con_reposicion numeric,
  devuelta_sin_reposicion numeric, total_de_notas numeric, otra_moneda boolean, por_repartir boolean,
  documentos uuid[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  las_ordenes uuid[];
BEGIN
  IF cardinality(los_documentos) > 500 THEN
    RAISE EXCEPTION 'demasiados documentos';
  END IF;
  SELECT coalesce(array_agg(DISTINCT f.orden_id), '{}') INTO las_ordenes
    FROM compras.facturas_de_ordenes f
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.documento_de_compra_id = ANY (los_documentos) AND f.vigente AND f.empresa_id = la_empresa;
  RETURN QUERY
  WITH facturado AS (
    SELECT f.linea_de_orden_id AS linea,
      sum(f.cantidad) FILTER (WHERE f.signo = 1) AS facturada,
      sum(CASE WHEN o.moneda = 'GTQ' THEN f.total ELSE f.total_en_moneda END) FILTER (WHERE f.signo = 1) AS total,
      sum(f.cantidad) FILTER (WHERE f.signo = -1 AND f.repone) AS con_reposicion,
      sum(f.cantidad) FILTER (WHERE f.signo = -1 AND NOT f.repone) AS sin_reposicion,
      sum(CASE WHEN o.moneda = 'GTQ' THEN f.total ELSE f.total_en_moneda END) FILTER (WHERE f.signo = -1) AS notas,
      bool_or(d.moneda <> o.moneda) AS otra_moneda,
      array_agg(DISTINCT f.documento_de_compra_id) AS documentos
    FROM compras.facturas_de_ordenes f
    JOIN compras.ordenes o ON o.id = f.orden_id
    JOIN libro_de_compras.documentos d ON d.id = f.documento_de_compra_id AND d.estado = 'vigente'
    WHERE f.orden_id = ANY (las_ordenes) AND f.vigente
    GROUP BY f.linea_de_orden_id
  ), recibos AS (
    SELECT lr.linea_de_orden_id AS linea, sum(lr.cantidad) AS cantidad
    FROM compras.recepciones r
    JOIN compras.lineas_de_recepciones lr ON lr.recepcion_id = r.id
    WHERE r.orden_id = ANY (las_ordenes) AND r.estado = 'vigente'
    GROUP BY lr.linea_de_orden_id
  ), devuelto AS (
    SELECT * FROM compras.devuelto_de_las_ordenes(las_ordenes)
  ), directo AS (
    SELECT * FROM compras.recibido_directo_de_las_ordenes(las_ordenes)
  )
  SELECT o.id, l.id, o.moneda::text, o.tipo_de_cambio_oficial, l.cantidad,
    CASE WHEN l.precio_unitario IS NOT NULL THEN l.total END,
    coalesce(r.cantidad, 0) - coalesce(v.cantidad, 0) + coalesce(x.cantidad, 0),
    coalesce(g.facturada, 0), coalesce(g.total, 0), coalesce(g.con_reposicion, 0), coalesce(g.sin_reposicion, 0),
    coalesce(g.notas, 0), g.otra_moneda, coalesce(x.por_repartir OR x.sin_convertir, false), g.documentos
  FROM facturado g
  JOIN compras.lineas_de_ordenes l ON l.id = g.linea
  JOIN compras.ordenes o ON o.id = l.orden_id AND o.empresa_id = la_empresa
  LEFT JOIN recibos r ON r.linea = l.id
  LEFT JOIN devuelto v ON v.linea_id = l.id
  LEFT JOIN directo x ON x.linea_id = l.id;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."cifras_para_cotejar"(uuid[]) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."cifras_para_cotejar"(uuid[]) TO arrancar_app;--> statement-breakpoint

-- 9) Los cambios de la tolerancia del cotejo se conservan mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('compras.configuracion', 'Deja quién cambió cuánto puede apartarse una factura de lo pedido y por qué.'),
  ('compras.excepciones', 'Deja quién aceptó una diferencia entre lo pedido, lo recibido y lo facturado.')
ON CONFLICT DO NOTHING;
