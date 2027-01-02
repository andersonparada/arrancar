-- VISTA-96-E: un documento no respalda dos ventas de ganado, tampoco cuando la otra es de una finca que quien liga no
-- ve (su venta de Ventas y cobros pudo facturarse después de ligarla, así que los únicos de la base no bastan). Da los
-- documentos ocupados por las ventas vigentes de la empresa de la transacción: solo ids, ningún monto ni nombre.
CREATE OR REPLACE FUNCTION ganaderia.respaldos_de_las_ventas()
RETURNS TABLE (venta_id uuid, modulo text, documento_id uuid, factura_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT v.id, v.modulo_del_documento, v.documento_de_venta_id, v.factura_del_documento_id
    FROM ganaderia.ventas v
   WHERE v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND v.documento_de_venta_id IS NOT NULL
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.respaldos_de_las_ventas() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.respaldos_de_las_ventas() TO arrancar_app;
