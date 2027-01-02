-- VISTA-98-B: una factura que cubre varias ventas puede respaldar varias ventas de ganado. El choque entre la venta y
-- su factura lo revisa quien liga, con el candado de la empresa: se quita la columna de la factura y su único, y la
-- función de los respaldos vuelve a crearse sin ella (cambia lo que devuelve, así que primero se elimina).
DROP FUNCTION ganaderia.respaldos_de_las_ventas();--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" DROP CONSTRAINT "ventas_factura_con_documento";--> statement-breakpoint
DROP INDEX "ganaderia"."ventas_factura_unica";--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" DROP COLUMN "factura_del_documento_id";--> statement-breakpoint
CREATE FUNCTION ganaderia.respaldos_de_las_ventas()
RETURNS TABLE (venta_id uuid, modulo text, documento_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT v.id, v.modulo_del_documento, v.documento_de_venta_id
    FROM ganaderia.ventas v
   WHERE v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND v.documento_de_venta_id IS NOT NULL
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.respaldos_de_las_ventas() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.respaldos_de_las_ventas() TO arrancar_app;
