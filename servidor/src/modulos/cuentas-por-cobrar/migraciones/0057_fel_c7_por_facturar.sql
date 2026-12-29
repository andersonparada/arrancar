-- FEL-C7: lo que queda por facturar a cada cliente a una fecha, para la cuadratura de «Clientes por facturar». Como
-- `lineas_sin_factura`: es de toda la empresa y `ventas` tiene alcance por caja, así que corre como el dueño (`security
-- definer`, sin RLS) y la empresa sale de `app.empresa_id`. No conoce permisos: los cuida cada caso de uso.
-- No se resta el anticipo del pedido: la partida pendiente de la entrega solo descuenta lo cobrado al entregar y el
-- anticipo sigue en Anticipos de clientes. Es anticipo el pago de un pedido (se entregó en otro momento que el de la
-- venta) que entró en la misma transacción que la venta.
CREATE FUNCTION cuentas_por_cobrar.por_facturar_al(p_fecha date)
RETURNS TABLE (cliente_id uuid, nombre_del_cliente text, monto_centavos bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  por_venta AS (
    SELECT v.cliente_id, v.nombre_del_cliente,
           (v.total * 100)::bigint - coalesce(
             (SELECT (sum(p.monto) * 100)::bigint FROM cuentas_por_cobrar.pagos_de_venta p
               WHERE p.empresa_id = v.empresa_id AND p.venta_id = v.id
                 AND NOT (v.entregada_en IS DISTINCT FROM v.vendida_en AND p.creado_en = v.creado_en)), 0) AS monto
      FROM cuentas_por_cobrar.ventas v
      JOIN cuentas_por_cobrar.formas_de_venta f
        ON f.id = v.forma_id AND f.empresa_id = v.empresa_id AND f.modo_fel = 'certificador'
     WHERE v.empresa_id = (SELECT id FROM empresa)
       AND v.cliente_id IS NOT NULL
       AND v.fecha_de_entrega <= p_fecha
       AND (v.estado_fiscal IN ('por_certificar', 'en_contingencia', 'rechazado') OR v.fecha_de_emision > p_fecha)
       AND (v.fecha_de_anulacion IS NULL OR v.fecha_de_anulacion > p_fecha)
  )
  SELECT cliente_id, max(nombre_del_cliente), sum(monto)::bigint
    FROM por_venta
   GROUP BY cliente_id
  HAVING sum(monto) <> 0
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.por_facturar_al(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.por_facturar_al(date) TO arrancar_app;
