-- D1-i: la factura del día del pequeño contribuyente. Junta ventas de varias cajas de un establecimiento, por su neto de
-- lo devuelto, y puede no cuadrar con ellas (con motivo). La llave ya no repite la caja: la cuida este disparador.
CREATE FUNCTION cuentas_por_cobrar.exigir_venta_de_su_caja()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizaciones r
       WHERE r.id = NEW.regularizacion_id AND r.empresa_id = NEW.empresa_id
         AND (r.caja_id IS NULL OR r.caja_id = NEW.caja_id)) THEN
    RAISE EXCEPTION 'La venta no es de la caja de la regularización'
      USING ERRCODE = 'foreign_key_violation', CONSTRAINT = 'regularizacion_ventas_de_su_caja';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER regularizacion_ventas_de_su_caja
  BEFORE INSERT OR UPDATE OF regularizacion_id, caja_id ON cuentas_por_cobrar.regularizacion_ventas
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.exigir_venta_de_su_caja();
--> statement-breakpoint
DROP FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(date);
--> statement-breakpoint
-- Las ventas sin factura de un día que pueden ir en la factura del día, una por fila. `entra` es el límite de ley
-- (menor que) y `marcada`, que no sea de un cliente con NIT o CUI. De una caja que el usuario no ve no salen la venta ni
-- la caja: solo su monto, para saber si la factura es justo por la suma.
CREATE FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(p_dia date, p_limite numeric)
RETURNS TABLE (venta_id uuid, numero text, caja_id uuid, caja text, localidad_id uuid, total_centavos bigint,
    entra boolean, marcada boolean, visible boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  usuario AS (SELECT nullif(current_setting('app.usuario_id', true), '')::uuid AS id),
  del_dia AS (
    SELECT v.*, x.devuelto, c.nombre AS nombre_de_caja, c.localidad_id,
           ('cuentas-por-cobrar.cajas' = any (string_to_array(current_setting('app.alcance_total', true), ','))
             OR v.caja_id IN (SELECT a.caja_id FROM cuentas_por_cobrar.accesos_a_cajas a
                  WHERE a.empresa_id = v.empresa_id AND a.usuario_id = (SELECT id FROM usuario))
             OR (v.clase_de_caja = 'directa' AND v.vendida_por = (SELECT id FROM usuario))) IS TRUE AS visible
      FROM cuentas_por_cobrar.ventas v
      JOIN cuentas_por_cobrar.cajas c ON c.empresa_id = v.empresa_id AND c.id = v.caja_id
     CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
             WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.clase = 'control' AND v.estado = 'vigente' AND v.fecha_de_entrega = p_dia
       AND v.inscrita_al_vender AND v.regimen_iva = 'pequeno_contribuyente'
       AND v.motivo_de_control IS DISTINCT FROM 'fel_externa' AND v.total > x.devuelto
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
             WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente)
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos f
             JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = f.id AND k.estado = 'vigente'
            WHERE f.empresa_id = v.empresa_id AND f.venta_id = v.id)
       -- Un servicio fiado se factura al cobrarlo completo (art. 34).
       AND NOT (EXISTS (SELECT 1 FROM cuentas_por_cobrar.lineas_de_venta l
              WHERE l.empresa_id = v.empresa_id AND l.venta_id = v.id AND l.tipo = 'servicio')
         AND EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos f
              WHERE f.empresa_id = v.empresa_id AND f.venta_id = v.id AND f.origen = 'venta_de_control'
                AND f.estado = 'vigente'
                AND f.total > coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_cobros a
                      WHERE a.cargo_id = f.id AND a.vigente), 0)
                  + coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_abonos a
                      WHERE a.cargo_id = f.id AND a.vigente), 0)))
  )
  SELECT CASE WHEN v.visible THEN v.id END,
         CASE WHEN v.visible THEN coalesce(v.numero_impreso, v.numero::text) END,
         CASE WHEN v.visible THEN v.caja_id END,
         CASE WHEN v.visible THEN v.nombre_de_caja END,
         v.localidad_id,
         ((v.total - v.devuelto) * 100)::bigint,
         v.total < p_limite,
         NOT EXISTS (SELECT 1 FROM terceros.clientes cl JOIN terceros.terceros t ON t.id = cl.tercero_id
             WHERE cl.id = v.cliente_id AND (coalesce(t.nit, 'CF') <> 'CF' OR t.dpi IS NOT NULL)),
         v.visible
    FROM del_dia v
   ORDER BY v.numero
$$;
--> statement-breakpoint
-- Además: el neto de lo devuelto (venta y renglones), el total original, el establecimiento, si ya tiene factura hecha
-- fuera y cuándo se anuló la última factura que la cubrió. La devolución va al final: la factura del día la admite.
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
    'totalCentavos', ((v.total - x.devuelto) * 100)::bigint,
    'totalOriginalCentavos', (v.total * 100)::bigint,
    'localidadId', (SELECT c.localidad_id FROM cuentas_por_cobrar.cajas c
        WHERE c.empresa_id = v.empresa_id AND c.id = v.caja_id),
    'felExterna', v.motivo_de_control IS NOT DISTINCT FROM 'fel_externa',
    'soltadaEl', (SELECT max(d.fecha_de_anulacion) FROM cuentas_por_cobrar.regularizacion_ventas rv
        JOIN cuentas_por_cobrar.regularizaciones r ON r.empresa_id = rv.empresa_id AND r.id = rv.regularizacion_id
        JOIN libro_de_ventas.documentos d ON d.empresa_id = r.empresa_id AND d.id = r.documento_de_libro_id
       WHERE rv.empresa_id = v.empresa_id AND rv.venta_id = v.id AND NOT rv.vigente),
    'inscrita', v.inscrita_al_vender, 'regimenIva', v.regimen_iva, 'condicion', v.condicion,
    'motivo', CASE
      WHEN v.clase <> 'control' OR v.estado <> 'vigente' OR v.fecha_de_entrega IS NULL THEN 'no_disponible'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
          WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente) THEN 'ya_ligada'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c
          JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = c.id AND k.estado = 'vigente'
         WHERE c.empresa_id = v.empresa_id AND c.venta_id = v.id) THEN 'con_castigo'
      WHEN NOT v.inscrita_al_vender THEN 'antes_de_la_inscripcion'
      WHEN x.devuelto > 0 THEN 'con_devolucion'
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
          'totalCentavos', ((l.total - coalesce((SELECT sum(ld.monto) FROM cuentas_por_cobrar.lineas_de_devolucion ld
                JOIN cuentas_por_cobrar.devoluciones_de_venta dv
                  ON dv.empresa_id = ld.empresa_id AND dv.id = ld.devolucion_id AND dv.estado = 'vigente'
               WHERE ld.empresa_id = l.empresa_id AND ld.linea_de_venta_id = l.id), 0)) * 100)::bigint,
          'esComponenteDeCombo', l.linea_de_combo_id IS NOT NULL) ORDER BY l.orden), '[]'::jsonb)
        FROM cuentas_por_cobrar.lineas_de_venta l WHERE l.empresa_id = v.empresa_id AND l.venta_id = v.id),
    'pagos', (SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'medioId', p.medio_id, 'montoCentavos', (p.monto * 100)::bigint,
          'cobroId', (SELECT c.id FROM cuentas_por_cobrar.cobros c
              WHERE c.empresa_id = p.empresa_id AND c.pago_de_venta_id = p.id AND c.estado = 'vigente' LIMIT 1))
          ORDER BY p.id), '[]'::jsonb)
        FROM cuentas_por_cobrar.pagos_de_venta p WHERE p.empresa_id = v.empresa_id AND p.venta_id = v.id AND p.vigente)
  )
  FROM cuentas_por_cobrar.ventas v
 CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
         WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
  LEFT JOIN cuentas_por_cobrar.documentos cargo ON cargo.empresa_id = v.empresa_id AND cargo.venta_id = v.id
    AND cargo.origen = 'venta_de_control' AND cargo.estado = 'vigente'
  WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ids)
  ORDER BY v.id;
END
$$;
--> statement-breakpoint
-- La regularización de la factura del día. Cada venta queda por su neto; la diferencia con la factura no crea ingreso ni
-- deuda. El límite de ley lo cuida el caso de uso.
CREATE FUNCTION cuentas_por_cobrar.guardar_factura_del_dia(p_documento uuid, p_ventas uuid[], p_fecha date, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
DECLARE
  v_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  v_anio integer := extract(year FROM p_fecha)::integer;
  v_motivo text := nullif(left(btrim(p_motivo), 300), '');
  v_ventas record;
  v_factura numeric(14,2);
  v_id uuid;
BEGIN
  SELECT count(*) AS cuantas, count(DISTINCT coalesce(c.localidad_id::text, '')) AS establecimientos,
         count(DISTINCT v.caja_id) AS cajas, min(v.caja_id::text)::uuid AS caja,
         sum(v.total - x.devuelto) AS total, min(v.fecha_de_entrega) AS desde, max(v.fecha_de_entrega) AS hasta
    INTO v_ventas
    FROM cuentas_por_cobrar.ventas v
    JOIN cuentas_por_cobrar.cajas c ON c.empresa_id = v.empresa_id AND c.id = v.caja_id
   CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
           WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
   WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ventas) AND v.clase = 'control' AND v.estado = 'vigente'
     AND v.inscrita_al_vender AND v.regimen_iva = 'pequeno_contribuyente' AND v.total > x.devuelto
     AND v.motivo_de_control IS DISTINCT FROM 'fel_externa';
  SELECT d.total INTO v_factura FROM libro_de_ventas.documentos d
   WHERE d.empresa_id = v_empresa AND d.id = p_documento AND d.estado = 'vigente' AND d.liga_ventas
     AND d.tipo = 'factura_pequeno_contribuyente';
  IF v_factura IS NULL OR v_ventas.cuantas = 0 OR v_ventas.cuantas > 500 OR v_ventas.cuantas <> cardinality(p_ventas)
     OR v_ventas.establecimientos <> 1 OR v_ventas.hasta > p_fecha
     OR date_trunc('month', v_ventas.desde::timestamp) <> date_trunc('month', v_ventas.hasta::timestamp)
     OR ((v_ventas.desde <> v_ventas.hasta OR v_factura <> v_ventas.total) AND v_motivo IS NULL) THEN
    RAISE EXCEPTION 'La factura del día no corresponde a esas ventas' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('regularizacion:' || v_empresa || ':' || v_anio, 0));
  INSERT INTO cuentas_por_cobrar.regularizaciones (empresa_id, numero, anio_de_numero, caja_id, forma_id,
      clase_de_forma, fecha, total, certificacion_id, origen_de_certificacion, documento_de_libro_id,
      dia_de_las_ventas, ultimo_dia_de_las_ventas, diferencia, motivo_de_la_factura_del_dia)
    SELECT v_empresa, coalesce(max(r.numero), 0) + 1, v_anio, CASE WHEN v_ventas.cajas = 1 THEN v_ventas.caja END,
           NULL, NULL, p_fecha, v_ventas.total, NULL, NULL, p_documento, v_ventas.desde, v_ventas.hasta,
           v_factura - v_ventas.total, v_motivo
      FROM cuentas_por_cobrar.regularizaciones r WHERE r.empresa_id = v_empresa AND r.anio_de_numero = v_anio
    RETURNING id INTO v_id;
  INSERT INTO cuentas_por_cobrar.regularizacion_ventas (empresa_id, regularizacion_id, venta_id, caja_id, monto)
    SELECT v_empresa, v_id, v.id, v.caja_id, v.total - coalesce((SELECT sum(d.total)
             FROM cuentas_por_cobrar.devoluciones_de_venta d
            WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente'), 0)
      FROM cuentas_por_cobrar.ventas v WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ventas);
  RETURN v_id;
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.soltar_regularizacion(p_documento uuid, p_motivo text)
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
           'documentoDeLibroId', r.documento_de_libro_id, 'diaDeLasVentas', r.dia_de_las_ventas,
           'ultimoDiaDeLasVentas', r.ultimo_dia_de_las_ventas, 'diferencia', r.diferencia,
           'motivoDeLaFacturaDelDia', r.motivo_de_la_factura_del_dia,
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
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(date, numeric) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.guardar_factura_del_dia(uuid, uuid[], date, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_del_dia_sin_factura(date, numeric) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.guardar_factura_del_dia(uuid, uuid[], date, text) TO arrancar_app;
