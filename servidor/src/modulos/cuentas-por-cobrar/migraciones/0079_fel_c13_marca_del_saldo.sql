-- FEL-C13: el saldo de una devolución fuera de plazo conserva su marca al aplicarlo a otra compra y devolverla.
-- Son `security definer` porque quien devuelve puede no tener la caja de la venta de donde viene el saldo.
DROP FUNCTION cuentas_por_cobrar.abonos_por_regularizar(uuid[]);
--> statement-breakpoint
-- Cuánto de cada saldo a favor lleva la marca y de qué venta salió. Sin nota, todo; con nota, solo lo heredado.
CREATE FUNCTION cuentas_por_cobrar.marcas_de_abonos(abonos uuid[])
RETURNS TABLE (abono_id uuid, venta_id uuid, marcado numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT d.id,
         coalesce(v.venta_id, n.venta_id),
         CASE WHEN v.por_regularizar THEN d.total ELSE coalesce(v.saldo_heredado, n.saldo_heredado, 0) END
    FROM cuentas_por_cobrar.documentos d
    LEFT JOIN cuentas_por_cobrar.certificaciones_fel c
      ON c.documento_de_libro_id = d.documento_id AND c.empresa_id = d.empresa_id
    LEFT JOIN cuentas_por_cobrar.devoluciones_de_venta v
      ON v.empresa_id = d.empresa_id AND v.estado = 'vigente'
     AND (v.id = d.devolucion_de_venta_id OR v.certificacion_id = c.id)
    LEFT JOIN cuentas_por_cobrar.notas_de_venta n ON n.documento_id = d.id AND n.empresa_id = d.empresa_id
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.id = ANY (abonos)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.marcas_de_abonos(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.marcas_de_abonos(uuid[]) TO arrancar_app;
--> statement-breakpoint
-- Lo pagado de una venta con saldo marcado (de otra venta) que todavía no le ha vuelto al cliente.
CREATE FUNCTION cuentas_por_cobrar.saldo_marcado_de_la_venta(venta uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  WITH pagado AS (
    SELECT a.abono_id, sum(a.monto) AS monto
      FROM cuentas_por_cobrar.ventas ve
      JOIN cuentas_por_cobrar.aplicaciones_de_abonos a
        ON a.cargo_id = ve.cargo_id AND a.empresa_id = ve.empresa_id AND a.vigente
     WHERE ve.id = venta
       AND ve.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     GROUP BY a.abono_id
  )
  SELECT greatest(
    coalesce((
      SELECT sum(least(p.monto, m.marcado))
        FROM pagado p
        JOIN cuentas_por_cobrar.marcas_de_abonos(ARRAY(SELECT abono_id FROM pagado)) m ON m.abono_id = p.abono_id
       WHERE m.venta_id IS DISTINCT FROM venta
    ), 0)
    - coalesce((
      SELECT sum(v.saldo_heredado) FROM cuentas_por_cobrar.devoluciones_de_venta v
       WHERE v.venta_id = venta AND v.estado = 'vigente'
         AND v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    ), 0)
    - coalesce((
      SELECT sum(n.saldo_heredado) FROM cuentas_por_cobrar.notas_de_venta n
       WHERE n.venta_id = venta
         AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    ), 0),
    0)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.saldo_marcado_de_la_venta(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.saldo_marcado_de_la_venta(uuid) TO arrancar_app;
