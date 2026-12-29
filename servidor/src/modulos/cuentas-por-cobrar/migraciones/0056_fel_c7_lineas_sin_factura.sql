-- FEL-C7: las líneas de lo entregado sin factura en un rango. `ventas` tiene alcance por caja y el ajuste de fin de mes y
-- los avisos al declarar son de toda la empresa, así que corre como el dueño (`security definer`, sin RLS): la empresa sale
-- de `app.empresa_id`. No conoce permisos: los cuida cada caso de uso.
CREATE FUNCTION cuentas_por_cobrar.lineas_sin_factura(p_inicio date, p_fin date)
RETURNS TABLE (
  venta_id uuid, numero integer, fecha_de_entrega date, cliente_id uuid, nombre_del_cliente text, estado_fiscal text,
  total_centavos bigint, pagado_centavos bigint, con_iva boolean, cerrada_el date, ajustada boolean, es_servicio boolean,
  clase_fiscal text, concepto_de_ingreso_id uuid, linea_centavos bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id)
  SELECT v.id, v.numero, v.fecha_de_entrega, v.cliente_id, v.nombre_del_cliente, v.estado_fiscal,
         (v.total * 100)::bigint,
         coalesce((SELECT (sum(p.monto) * 100)::bigint FROM cuentas_por_cobrar.pagos_de_venta p
                    WHERE p.empresa_id = v.empresa_id AND p.venta_id = v.id), 0),
         coalesce(v.inscrita_al_vender AND v.regimen_iva = 'general', false),
         -- El primer día en que dejó de estar pendiente: el de la factura o el de la anulación, si ya pasó.
         least(v.fecha_de_emision, v.fecha_de_anulacion),
         EXISTS (SELECT 1 FROM cuentas_por_cobrar.ajustes_sin_factura a
                  WHERE a.venta_id = v.id AND a.empresa_id = v.empresa_id),
         l.tipo = 'servicio', l.clase_fiscal, l.concepto_de_ingreso_id, (l.total * 100)::bigint
    FROM cuentas_por_cobrar.ventas v
    JOIN cuentas_por_cobrar.formas_de_venta f
      ON f.id = v.forma_id AND f.empresa_id = v.empresa_id AND f.modo_fel = 'certificador'
    JOIN cuentas_por_cobrar.lineas_de_venta l
      ON l.venta_id = v.id AND l.empresa_id = v.empresa_id AND l.tipo <> 'combo'
   WHERE v.empresa_id = (SELECT id FROM empresa)
     AND v.clase = 'formal'
     AND v.fecha_de_entrega BETWEEN p_inicio AND p_fin
     AND (v.estado_fiscal IN ('por_certificar', 'en_contingencia', 'rechazado') OR v.fecha_de_emision > p_fin)
     AND (v.fecha_de_anulacion IS NULL OR v.fecha_de_anulacion > p_fin)
   ORDER BY v.fecha_de_entrega, v.numero, l.orden
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.lineas_sin_factura(date, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.lineas_sin_factura(date, date) TO arrancar_app;
