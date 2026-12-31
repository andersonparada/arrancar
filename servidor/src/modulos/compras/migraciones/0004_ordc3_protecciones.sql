-- ORD-C3: lo que drizzle-kit no sabe escribir.
-- 1) Corregir una orden vuelve a escribir sus líneas con el mismo id: la llave de lo recibido se revisa al confirmar.
ALTER TABLE "compras"."lineas_de_recepciones"
  ALTER CONSTRAINT "lineas_de_recepciones_linea_de_orden_fk" DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint

-- 2) Solo se recibe de una orden vigente, y un recibo anulado no revive.
CREATE FUNCTION "compras"."proteger_recepcion"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  el_estado text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado <> 'vigente' OR NEW.orden_id <> OLD.orden_id THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
    END IF;
    RETURN NEW;
  END IF;
  SELECT o.estado INTO el_estado FROM compras.ordenes o WHERE o.id = NEW.orden_id FOR SHARE;
  IF el_estado IS DISTINCT FROM 'vigente' OR NEW.estado <> 'vigente' THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "recepciones_protegidas" BEFORE INSERT OR UPDATE ON "compras"."recepciones"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_recepcion"();--> statement-breakpoint

-- 3) Cada renglón recibido es de una línea de la misma orden.
CREATE FUNCTION "compras"."proteger_linea_recibida"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM compras.recepciones r
    JOIN compras.lineas_de_ordenes l ON l.orden_id = r.orden_id
    WHERE r.id = NEW.recepcion_id AND l.id = NEW.linea_de_orden_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "lineas_de_recepciones_de_su_orden" BEFORE INSERT ON "compras"."lineas_de_recepciones"
FOR EACH ROW EXECUTE FUNCTION "compras"."proteger_linea_recibida"();--> statement-breakpoint

-- 4) Con algo recibido no se anula la orden.
CREATE FUNCTION "compras"."proteger_anulacion_con_recibos"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM compras.recepciones r WHERE r.orden_id = NEW.id AND r.estado = 'vigente') THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "ordenes_con_recibos_no_se_anulan" BEFORE UPDATE ON "compras"."ordenes"
FOR EACH ROW WHEN (NEW.estado = 'anulada') EXECUTE FUNCTION "compras"."proteger_anulacion_con_recibos"();--> statement-breakpoint

-- 5) Lo devuelto antes de la factura de lo que se recibió, en la unidad en que se pidió. La devolución se hace en
--    Inventarios, por bodega: la función ve todas las de la empresa de la transacción y solo entrega cantidades.
CREATE FUNCTION "compras"."devuelto_de_las_ordenes"(las_ordenes uuid[])
RETURNS TABLE (linea_id uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT lr.linea_de_orden_id,
    round(sum(lr.cantidad * abs(salida.cantidad) / abs(entrada.cantidad)), 4)
  FROM compras.recepciones r
  JOIN compras.lineas_de_recepciones lr ON lr.recepcion_id = r.id
  JOIN inventarios.movimientos entrada ON entrada.linea_de_origen_id = lr.id AND entrada.vigente
    AND entrada.tipo = 'entrada' AND entrada.empresa_id = r.empresa_id
  JOIN inventarios.movimientos salida ON salida.movimiento_de_origen_id = entrada.id AND salida.vigente
    AND salida.tipo = 'salida'
  JOIN inventarios.documentos d ON d.id = salida.documento_id AND d.estado = 'vigente'
    AND d.clase = 'devolucion_por_facturar'
  WHERE r.orden_id = ANY (las_ordenes) AND r.estado = 'vigente'
    AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  GROUP BY lr.linea_de_orden_id
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."devuelto_de_las_ordenes"(uuid[]) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."devuelto_de_las_ordenes"(uuid[]) TO arrancar_app;--> statement-breakpoint

-- 6) Las órdenes para bodega sin terminar de una cuenta, para no apagar Inventarios: solo cuenta.
CREATE FUNCTION "compras"."ordenes_para_bodega_de_la_cuenta"(la_cuenta uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*)::integer FROM compras.ordenes o
  WHERE o.cuenta_id = la_cuenta AND o.estado IN ('por_autorizar', 'vigente') AND EXISTS (
    SELECT 1 FROM compras.lineas_de_ordenes l
    WHERE l.orden_id = o.id
      AND (l.destino_del_costo = 'inventario' OR l.articulo_id IS NOT NULL OR l.unidad_id IS NOT NULL)
  )
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."ordenes_para_bodega_de_la_cuenta"(uuid) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."ordenes_para_bodega_de_la_cuenta"(uuid) TO arrancar_app;
