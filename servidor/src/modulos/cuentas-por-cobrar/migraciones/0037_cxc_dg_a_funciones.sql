-- CXC-DG-A: las ventas sin caja del saldo de dinero guardado. `pagos_de_venta` tiene alcance por caja y un saldo parcial
-- sería falso, así que corre como el dueño (`security definer`, sin RLS): la empresa sale de `app.empresa_id` (también en
-- el `exists`) y solo devuelve sumas por día, concepto y medio. No conoce permisos: los cuida cada ruta.
CREATE FUNCTION cuentas_por_cobrar.ventas_del_dinero_guardado(p_desde date, p_hasta date)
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
  renglones AS (
    SELECT dia AS fecha, 'venta'::text AS concepto, medio, monto FROM pagos
    UNION ALL
    SELECT fecha_de_anulacion, 'venta_anulada',
           CASE devuelto_con WHEN 'efectivo' THEN 'efectivo' WHEN 'mismo_cheque' THEN 'cheque'
             WHEN 'no_se_cobro' THEN medio END,
           -monto
      FROM pagos WHERE devuelto_con IS NOT NULL
  )
  SELECT r.fecha, r.concepto, r.medio, sum(r.monto) FROM renglones r
   WHERE r.medio IS NOT NULL AND r.fecha <= p_hasta AND (p_desde IS NULL OR r.fecha >= p_desde)
   GROUP BY 1, 2, 3
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.ventas_del_dinero_guardado(date, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.ventas_del_dinero_guardado(date, date) TO arrancar_app;
--> statement-breakpoint
-- Un medio de pago no cambia si es efectivo: el saldo de dinero guardado se suma con lo que dice hoy.
CREATE TRIGGER proteger_es_efectivo BEFORE UPDATE ON cuentas_por_cobrar.medios_de_pago
  FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('es_efectivo', 'clave_de_sistema');
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE columna text;
BEGIN
  FOREACH columna IN ARRAY TG_ARGV LOOP
    IF to_jsonb(OLD) ->> columna IS NOT NULL AND to_jsonb(OLD) ->> columna IS DISTINCT FROM to_jsonb(NEW) ->> columna THEN
      RAISE EXCEPTION 'La columna % se anota una sola vez.', columna USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER anotar_devuelto_con BEFORE UPDATE ON cuentas_por_cobrar.cobros
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('devuelto_con');
--> statement-breakpoint
CREATE TRIGGER anotar_devuelto_con BEFORE UPDATE ON cuentas_por_cobrar.pagos_de_venta
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('devuelto_con');
--> statement-breakpoint
CREATE TRIGGER anotar_fecha_de_reversa BEFORE UPDATE ON cuentas_por_cobrar.depositos_de_efectivo
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('fecha_de_reversa');
