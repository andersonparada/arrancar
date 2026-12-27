-- VCJ-14: la nota de una devolución se puede descartar como error de captura cuando la devolución ya está anulada.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.descartar_certificacion_fel() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  -- La generada no tiene valor todavía en un disparador `before`: se deja fuera de la comparación.
  sellos text[] := array['descartada_en', 'actualizado_en', 'actualizado_por', 'fecha_de_anulacion_sat'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF new.descartada_en IS NOT NULL THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
    RETURN new;
  END IF;
  IF old.descartada_en IS NOT NULL THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.descartada_en IS NULL THEN RETURN new; END IF;
  -- Falla cerrado: si quien descarta no ve la venta (RLS por caja), tampoco puede descartar.
  IF usuario IS NULL
     OR old.medio <> 'transcripcion' OR old.estado_sat <> 'vigente'
     OR (to_jsonb(new) - sellos) IS DISTINCT FROM (to_jsonb(old) - sellos)
     OR NOT (
       (old.origen = 'venta_formal' AND EXISTS (SELECT 1 FROM cuentas_por_cobrar.ventas v
          WHERE v.certificacion_id = old.id AND v.empresa_id = old.empresa_id
            AND v.clase = 'formal' AND v.estado = 'anulada'))
       -- VCJ-14: la nota de una devolución se descarta solo con la devolución ya anulada.
       OR (old.origen = 'devolucion' AND EXISTS (SELECT 1 FROM cuentas_por_cobrar.devoluciones_de_venta d
          WHERE d.certificacion_id = old.id AND d.empresa_id = old.empresa_id AND d.estado = 'anulada'))) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  new.descartada_en := now();
  new.actualizado_en := now();
  new.actualizado_por := usuario;
  RETURN new;
END $$;--> statement-breakpoint
--> statement-breakpoint
-- El dinero entregado al devolver una venta sin caja sale del dinero guardado.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.ventas_del_dinero_guardado(p_desde date, p_hasta date)
RETURNS TABLE (fecha date, concepto text, medio text, monto numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  pagos AS (
    -- El dinero es del día de la venta si se pagó al registrarla y, si no, del día del pago.
    SELECT CASE WHEN p.creado_en = v.creado_en THEN v.fecha
             ELSE (p.creado_en AT TIME ZONE 'America/Guatemala')::date END AS dia,
           CASE WHEN m.es_efectivo THEN 'efectivo' WHEN m.clave_de_sistema = 'cheque' THEN 'cheque' END AS medio,
           p.monto, p.devuelto_con, v.fecha_de_anulacion
      FROM cuentas_por_cobrar.pagos_de_venta p
      JOIN cuentas_por_cobrar.ventas v ON v.id = p.venta_id AND v.empresa_id = p.empresa_id
      JOIN cuentas_por_cobrar.medios_de_pago m ON m.id = p.medio_id AND m.empresa_id = p.empresa_id
     WHERE p.empresa_id = (SELECT id FROM empresa) AND p.clase_de_caja = 'directa'
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.cobros c
             WHERE c.empresa_id = (SELECT id FROM empresa) AND c.venta_id = p.venta_id AND c.forma = 'directo'
               AND c.creado_en = p.creado_en)
  ),
  medios AS (
    SELECT id, CASE WHEN es_efectivo THEN 'efectivo' WHEN clave_de_sistema = 'cheque' THEN 'cheque' END AS medio
      FROM cuentas_por_cobrar.medios_de_pago WHERE empresa_id = (SELECT id FROM empresa)
  ),
  devueltas AS (
    SELECT v.fecha, v.fecha_de_anulacion, v.medio_id, v.entregado FROM cuentas_por_cobrar.devoluciones_de_venta v
     WHERE v.empresa_id = (SELECT id FROM empresa) AND v.clase_de_caja = 'directa' AND v.entregado > 0
       AND v.devuelto_con IS NULL
       AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar.devoluciones x
             WHERE x.empresa_id = (SELECT id FROM empresa) AND x.devolucion_de_venta_id = v.id)
  ),
  renglones AS (
    SELECT dia AS fecha, 'venta'::text AS concepto, medio, monto FROM pagos
    UNION ALL
    SELECT fecha_de_anulacion, 'venta_anulada',
           CASE devuelto_con WHEN 'efectivo' THEN 'efectivo' WHEN 'mismo_cheque' THEN 'cheque'
             WHEN 'no_se_cobro' THEN medio END,
           -monto
      FROM pagos WHERE devuelto_con IS NOT NULL
    UNION ALL
    -- VCJ-14: lo entregado al devolver una venta sin caja que no pasó por una devolución de la cartera.
    SELECT d.fecha, 'devolucion', m.medio, -d.entregado FROM devueltas d JOIN medios m ON m.id = d.medio_id
    UNION ALL
    SELECT d.fecha_de_anulacion, 'devolucion_anulada', m.medio, d.entregado
      FROM devueltas d JOIN medios m ON m.id = d.medio_id WHERE d.fecha_de_anulacion IS NOT NULL
  )
  SELECT r.fecha, r.concepto, r.medio, sum(r.monto) FROM renglones r
   WHERE r.medio IS NOT NULL AND r.fecha <= p_hasta AND (p_desde IS NULL OR r.fecha >= p_desde)
   GROUP BY 1, 2, 3
$$;
--> statement-breakpoint
-- Una devolución anulada no revive, y su anulación se anota una sola vez.
CREATE FUNCTION cuentas_por_cobrar.devolucion_de_venta_no_revive() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'Una devolución anulada no vuelve a estar vigente.' USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER devolucion_de_venta_no_revive BEFORE UPDATE ON cuentas_por_cobrar.devoluciones_de_venta
  FOR EACH ROW WHEN (old.estado = 'anulada' AND new.estado IS DISTINCT FROM old.estado)
  EXECUTE FUNCTION cuentas_por_cobrar.devolucion_de_venta_no_revive();
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.devoluciones_de_venta
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('fecha_de_anulacion', 'anulado_en', 'anulado_por', 'autorizacion_de_anulacion_id');
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('cuentas-por-cobrar.devoluciones-de-venta', 'Mercadería y dinero que volvieron de una venta, y quién lo autorizó.')
ON CONFLICT DO NOTHING;
