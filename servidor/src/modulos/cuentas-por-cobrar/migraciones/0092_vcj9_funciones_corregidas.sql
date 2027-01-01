-- VCJ-9, revisión de datos y seguridad. La búsqueda separa las ventas del cliente de las de mostrador, que traen tope
-- (con muchas ventas leía todas y no cabían en una consulta). Bloquear dice además qué factura ya cubre cada venta, y
-- guardar exige que el total de las ventas sea el del documento.
DROP FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer);
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.ventas_por_ligar(p_cliente uuid, p_total numeric, p_fecha date, p_dias integer,
    p_maximo integer)
RETURNS TABLE (venta_id uuid, numero text, fecha date, total_centavos bigint, fiada boolean, motivo text, del_cliente boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  usuario AS (SELECT nullif(current_setting('app.usuario_id', true), '')::uuid AS id),
  anotadas AS (
    -- Las del cliente pedido, todas.
    (SELECT v.*, x.devuelto
      FROM cuentas_por_cobrar.ventas v
     CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
             WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.clase = 'control' AND v.estado = 'vigente' AND v.fecha_de_entrega IS NOT NULL
       AND v.fecha_de_entrega <= p_fecha + 31 AND v.cliente_id = p_cliente
       AND v.total > x.devuelto AND (p_total IS NULL OR v.total = p_total OR v.total - x.devuelto = p_total)
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
             WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente))
    UNION ALL
    -- Las de mostrador: las más recientes, hasta el máximo. Para elegirlas (sin total) solo las que el usuario ve,
    -- antes del tope: las de otras cajas no deben esconder las suyas.
    (SELECT v.*, x.devuelto
      FROM cuentas_por_cobrar.ventas v
     CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
             WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.clase = 'control' AND v.estado = 'vigente' AND v.cliente_id IS NULL
       AND v.fecha_de_entrega >= coalesce(p_fecha - p_dias, '-infinity'::date) AND v.fecha_de_entrega <= p_fecha + 31
       AND v.total > x.devuelto AND (p_total IS NULL OR v.total = p_total OR v.total - x.devuelto = p_total)
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
             WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente)
       AND (p_total IS NOT NULL
         OR 'cuentas-por-cobrar.cajas' = any (string_to_array(current_setting('app.alcance_total', true), ','))
         OR v.caja_id IN (SELECT a.caja_id FROM cuentas_por_cobrar.accesos_a_cajas a
              WHERE a.empresa_id = (SELECT id FROM empresa) AND a.usuario_id = (SELECT id FROM usuario))
         OR (v.clase_de_caja = 'directa' AND v.vendida_por = (SELECT id FROM usuario)))
     ORDER BY v.fecha_de_entrega DESC, v.numero DESC
     LIMIT p_maximo)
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
         END,
         coalesce(v.cliente_id = p_cliente, false)
    FROM anotadas v
   ORDER BY (v.cliente_id IS NULL), v.fecha_de_entrega DESC, v.numero DESC
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_por_ligar(uuid, numeric, date, integer, integer) TO arrancar_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.ventas_para_ligar(p_ids uuid[])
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
    -- La factura que ya la cubre: con ella se reconoce un «sí» que se envía otra vez.
    'ligadaA', (SELECT jsonb_build_object('documentoId', d.id, 'serie', d.serie, 'numero', d.numero,
          'autorizacion', d.autorizacion_fel, 'fecha', d.fecha_emision, 'totalCentavos', (d.total * 100)::bigint,
          'clienteId', d.cliente_id, 'ventas', (SELECT count(*) FROM cuentas_por_cobrar.regularizacion_ventas o
              WHERE o.empresa_id = r.empresa_id AND o.regularizacion_id = r.id))
        FROM cuentas_por_cobrar.regularizacion_ventas rv
        JOIN cuentas_por_cobrar.regularizaciones r ON r.empresa_id = rv.empresa_id AND r.id = rv.regularizacion_id
        JOIN libro_de_ventas.documentos d ON d.empresa_id = r.empresa_id AND d.id = r.documento_de_libro_id
       WHERE rv.empresa_id = v.empresa_id AND rv.venta_id = v.id AND rv.vigente AND d.estado = 'vigente'),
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
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.guardar_regularizacion(p_documento uuid, p_ventas uuid[], p_fecha date)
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
        WHERE d.empresa_id = v_empresa AND d.id = p_documento AND d.estado = 'vigente' AND d.liga_ventas
          AND d.total = v_total) THEN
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
COMMENT ON FUNCTION cuentas_por_cobrar.soltar_regularizacion(uuid, text) IS
  'No revisa el estado del documento: solo la llama la anulación de la factura, dentro de su transacción.';
