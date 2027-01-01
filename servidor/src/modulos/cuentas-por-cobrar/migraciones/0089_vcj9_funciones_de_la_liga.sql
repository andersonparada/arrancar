-- VCJ-9 (D1): ligar la factura del Libro de ventas con las ventas ya anotadas sin factura. Quien registra en el libro
-- puede no tener la caja de la venta, y `ventas` tiene alcance por caja: buscar, bloquear y escribir la regularización
-- corre como el dueño (`security definer`, sin RLS). La empresa sale de `app.empresa_id`; los permisos los cuida cada
-- caso de uso. Buscar devuelve lo mínimo: número, fecha, total, si es fiada y por qué no se puede ligar.
CREATE FUNCTION cuentas_por_cobrar.ventas_por_ligar(p_cliente uuid, p_total numeric, p_fecha date, p_dias integer)
RETURNS TABLE (venta_id uuid, numero text, fecha date, total_centavos bigint, fiada boolean, motivo text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  anotadas AS (
    SELECT v.*, coalesce((SELECT sum(d.total) FROM cuentas_por_cobrar.devoluciones_de_venta d
             WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente'), 0) AS devuelto
      FROM cuentas_por_cobrar.ventas v
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.clase = 'control' AND v.estado = 'vigente' AND v.fecha_de_entrega IS NOT NULL
       AND v.fecha_de_entrega <= p_fecha + 31
       AND (v.cliente_id = p_cliente
         OR (v.cliente_id IS NULL AND (p_dias IS NULL OR v.fecha_de_entrega >= p_fecha - p_dias)))
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
             WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente)
  )
  SELECT v.id, coalesce(v.numero_impreso, v.numero::text), v.fecha_de_entrega,
         ((v.total - v.devuelto) * 100)::bigint,
         EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c WHERE c.empresa_id = v.empresa_id
             AND c.venta_id = v.id AND c.origen = 'venta_de_control' AND c.estado = 'vigente'),
         CASE
           WHEN v.devuelto > 0 THEN 'con_devolucion'
           WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c
               JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = c.id AND k.estado = 'vigente'
              WHERE c.empresa_id = v.empresa_id AND c.venta_id = v.id) THEN 'con_castigo'
           WHEN NOT v.inscrita_al_vender THEN 'antes_de_la_inscripcion'
           WHEN v.fecha_de_entrega > p_fecha THEN 'entrega_posterior'
         END
    FROM anotadas v
   WHERE v.total > v.devuelto AND (p_total IS NULL OR v.total = p_total OR v.total - v.devuelto = p_total)
   ORDER BY v.fecha_de_entrega DESC, v.numero DESC
$$;
--> statement-breakpoint
-- Lo vendido sin factura y sin cliente en un día (la factura diaria del pequeño contribuyente, art. 49 de la Ley del IVA).
CREATE FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(p_fecha date)
RETURNS TABLE (cuantas integer, total_centavos bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  SELECT count(*)::integer, coalesce(sum(v.total) * 100, 0)::bigint
    FROM cuentas_por_cobrar.ventas v
   WHERE v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND v.clase = 'control' AND v.estado = 'vigente' AND v.cliente_id IS NULL AND v.fecha_de_entrega = p_fecha
     AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
           WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente)
$$;
--> statement-breakpoint
-- Bloquea las ventas en orden de id y devuelve lo necesario para validar la liga y contarla a Contabilidad.
CREATE FUNCTION cuentas_por_cobrar.ventas_para_ligar(p_ids uuid[])
RETURNS TABLE (venta jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
DECLARE
  v_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
BEGIN
  PERFORM 1 FROM cuentas_por_cobrar.ventas v
    WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ids) ORDER BY v.id FOR UPDATE;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', v.id, 'numero', coalesce(v.numero_impreso, v.numero::text), 'cajaId', v.caja_id,
    'clienteId', v.cliente_id, 'esDirecta', v.clase_de_caja = 'directa', 'fecha', v.fecha_de_entrega,
    'totalCentavos', (v.total * 100)::bigint, 'inscrita', v.inscrita_al_vender, 'regimenIva', v.regimen_iva,
    'condicion', v.condicion,
    'motivo', CASE
      WHEN v.clase <> 'control' OR v.estado <> 'vigente' OR v.fecha_de_entrega IS NULL THEN 'no_disponible'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
          WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente) THEN 'ya_ligada'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.devoluciones_de_venta d
          WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') THEN 'con_devolucion'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c
          JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = c.id AND k.estado = 'vigente'
         WHERE c.empresa_id = v.empresa_id AND c.venta_id = v.id) THEN 'con_castigo'
      WHEN NOT v.inscrita_al_vender THEN 'antes_de_la_inscripcion'
    END,
    'cargoId', cargo.id,
    'conSaldo', coalesce((cargo.total * 100)::bigint > 0 AND cargo.total
        > coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_cobros a
              WHERE a.cargo_id = cargo.id AND a.vigente), 0)
        + coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_abonos a
              WHERE a.cargo_id = cargo.id AND a.vigente), 0), false),
    'lineas', (SELECT coalesce(jsonb_agg(jsonb_build_object(
          'tipo', l.tipo, 'claseFiscal', l.clase_fiscal, 'conceptoDeIngresoId', l.concepto_de_ingreso_id,
          'totalCentavos', (l.total * 100)::bigint, 'esComponenteDeCombo', l.linea_de_combo_id IS NOT NULL)
          ORDER BY l.orden), '[]'::jsonb)
        FROM cuentas_por_cobrar.lineas_de_venta l WHERE l.empresa_id = v.empresa_id AND l.venta_id = v.id),
    'pagos', (SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'medioId', p.medio_id, 'montoCentavos', (p.monto * 100)::bigint,
          'cobroId', (SELECT c.id FROM cuentas_por_cobrar.cobros c
              WHERE c.empresa_id = p.empresa_id AND c.pago_de_venta_id = p.id AND c.estado = 'vigente' LIMIT 1))
          ORDER BY p.id), '[]'::jsonb)
        FROM cuentas_por_cobrar.pagos_de_venta p WHERE p.empresa_id = v.empresa_id AND p.venta_id = v.id AND p.vigente)
  )
  FROM cuentas_por_cobrar.ventas v
  LEFT JOIN cuentas_por_cobrar.documentos cargo ON cargo.empresa_id = v.empresa_id AND cargo.venta_id = v.id
    AND cargo.origen = 'venta_de_control' AND cargo.estado = 'vigente'
  WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ids)
  ORDER BY v.id;
END
$$;
--> statement-breakpoint
-- La regularización de una factura del libro: correlativo propio por año, sin forma ni certificación.
CREATE FUNCTION cuentas_por_cobrar.guardar_regularizacion(p_documento uuid, p_ventas uuid[], p_fecha date)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
DECLARE
  v_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  v_anio integer := extract(year FROM p_fecha)::integer;
  v_caja uuid;
  v_total numeric(14,2);
  v_cuantas integer;
  v_cajas integer;
  v_id uuid;
BEGIN
  SELECT count(*), count(DISTINCT v.caja_id), min(v.caja_id::text)::uuid, sum(v.total)
    INTO v_cuantas, v_cajas, v_caja, v_total
    FROM cuentas_por_cobrar.ventas v
   WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ventas) AND v.clase = 'control' AND v.estado = 'vigente';
  IF v_cuantas = 0 OR v_cuantas <> cardinality(p_ventas) OR v_cajas <> 1 OR NOT EXISTS (
       SELECT 1 FROM libro_de_ventas.documentos d
        WHERE d.empresa_id = v_empresa AND d.id = p_documento AND d.estado = 'vigente' AND d.liga_ventas) THEN
    RAISE EXCEPTION 'La regularización no corresponde a ventas ni a un documento de la empresa'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('regularizacion:' || v_empresa || ':' || v_anio, 0));
  INSERT INTO cuentas_por_cobrar.regularizaciones (empresa_id, numero, anio_de_numero, caja_id, forma_id,
      clase_de_forma, fecha, total, certificacion_id, origen_de_certificacion, documento_de_libro_id)
    SELECT v_empresa, coalesce(max(r.numero), 0) + 1, v_anio, v_caja, NULL, NULL, p_fecha, v_total, NULL, NULL,
           p_documento
      FROM cuentas_por_cobrar.regularizaciones r WHERE r.empresa_id = v_empresa AND r.anio_de_numero = v_anio
    RETURNING id INTO v_id;
  INSERT INTO cuentas_por_cobrar.regularizacion_ventas (empresa_id, regularizacion_id, venta_id, caja_id, monto)
    SELECT v_empresa, v_id, v.id, v.caja_id, v.total FROM cuentas_por_cobrar.ventas v
     WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ventas);
  RETURN v_id;
END
$$;
--> statement-breakpoint
-- Suelta la regularización de un documento que se anula y devuelve cómo estaba, para la auditoría.
CREATE FUNCTION cuentas_por_cobrar.soltar_regularizacion(p_documento uuid, p_motivo text)
RETURNS TABLE (regularizacion_id uuid, anterior jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
DECLARE
  v_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  v_id uuid;
  v_anterior jsonb;
BEGIN
  SELECT r.id, jsonb_build_object('numero', r.numero, 'anio', r.anio_de_numero, 'fecha', r.fecha, 'total', r.total,
           'documentoDeLibroId', r.documento_de_libro_id,
           'ventas', (SELECT jsonb_agg(v.venta_id) FROM cuentas_por_cobrar.regularizacion_ventas v
                       WHERE v.empresa_id = r.empresa_id AND v.regularizacion_id = r.id))
    INTO v_id, v_anterior
    FROM cuentas_por_cobrar.regularizaciones r
   WHERE r.empresa_id = v_empresa AND r.documento_de_libro_id = p_documento AND r.estado = 'vigente'
   FOR UPDATE;
  IF v_id IS NULL THEN
    RETURN;
  END IF;
  UPDATE cuentas_por_cobrar.regularizaciones r
     SET estado = 'anulada', fecha_de_anulacion = (now() AT TIME ZONE 'America/Guatemala')::date, anulado_en = now(),
         anulado_por = nullif(current_setting('app.usuario_id', true), '')::uuid,
         motivo_de_anulacion = left(p_motivo, 300), actualizado_en = now(),
         actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE r.id = v_id;
  UPDATE cuentas_por_cobrar.regularizacion_ventas v
     SET vigente = false, actualizado_en = now(),
         actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE v.empresa_id = v_empresa AND v.regularizacion_id = v_id;
  RETURN QUERY SELECT v_id, v_anterior;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(date) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_para_ligar(uuid[]) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.guardar_regularizacion(uuid, uuid[], date) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.soltar_regularizacion(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(date) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_para_ligar(uuid[]) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.guardar_regularizacion(uuid, uuid[], date) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.soltar_regularizacion(uuid, text) TO arrancar_app;
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.regularizaciones', 'Qué ventas sin factura se ligaron con una factura, y cuándo se soltaron.')
ON CONFLICT DO NOTHING;
