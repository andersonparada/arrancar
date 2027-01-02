-- VISTA-96-E: la venta y su factura del Libro de ventas son el mismo respaldo. La factura de una venta es la de su
-- certificación o la de la regularización vigente («Registrar su factura», la que cubre varias ventas o la del día).
-- Devuelve solo las facturas vigentes: las pedidas y las de las ventas pedidas, con todas las ventas que cubren. Cruza
-- las cajas (quien pregunta puede no verlas) y da solo ids y el número de la factura, de la empresa de la transacción.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.facturas_de_ventas(p_ventas uuid[], p_facturas uuid[])
RETURNS TABLE (venta_id uuid, factura_id uuid, numero text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp SET row_security = off AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ), pares AS (
    SELECT v.id AS venta_id, c.documento_de_libro_id AS factura_id
      FROM cuentas_por_cobrar.ventas v
      JOIN cuentas_por_cobrar.certificaciones_fel c ON c.id = v.certificacion_id AND c.empresa_id = v.empresa_id
     WHERE v.empresa_id = (SELECT id FROM empresa)
    UNION
    SELECT rv.venta_id, coalesce(r.documento_de_libro_id, c.documento_de_libro_id)
      FROM cuentas_por_cobrar.regularizacion_ventas rv
      JOIN cuentas_por_cobrar.regularizaciones r ON r.id = rv.regularizacion_id AND r.empresa_id = rv.empresa_id
      LEFT JOIN cuentas_por_cobrar.certificaciones_fel c ON c.id = r.certificacion_id AND c.empresa_id = r.empresa_id
     WHERE rv.empresa_id = (SELECT id FROM empresa) AND rv.vigente
  ), vigentes AS (
    SELECT p.venta_id, p.factura_id, concat_ws('-', d.serie, d.numero) AS numero
      FROM pares p
      JOIN libro_de_ventas.documentos d ON d.id = p.factura_id AND d.empresa_id = (SELECT id FROM empresa)
     WHERE d.estado = 'vigente'
  )
  SELECT g.venta_id, g.factura_id, g.numero
    FROM vigentes g
   WHERE g.factura_id = ANY (p_facturas)
      OR g.factura_id IN (SELECT s.factura_id FROM vigentes s WHERE s.venta_id = ANY (p_ventas))
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.facturas_de_ventas(uuid[], uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.facturas_de_ventas(uuid[], uuid[]) TO arrancar_app;
