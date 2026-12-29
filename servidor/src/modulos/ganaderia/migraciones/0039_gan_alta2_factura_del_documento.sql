ALTER TABLE "ganaderia"."ventas" ADD COLUMN "factura_del_documento_id" uuid;--> statement-breakpoint
-- Las ligadas desde el Libro de ventas ya dicen su factura. Las de Ventas y cobros no se completan aquí (este módulo no
-- depende de ese esquema): no hay empresas en producción y basta volver a ligarlas.
UPDATE "ganaderia"."ventas" SET "factura_del_documento_id" = "documento_de_venta_id"
 WHERE "modulo_del_documento" = 'libro-de-ventas';--> statement-breakpoint
CREATE UNIQUE INDEX "ventas_factura_unica" ON "ganaderia"."ventas" USING btree ("empresa_id","factura_del_documento_id") WHERE "ganaderia"."ventas"."estado" = 'vigente' and "ganaderia"."ventas"."factura_del_documento_id" is not null;--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ADD CONSTRAINT "ventas_factura_con_documento" CHECK ("ganaderia"."ventas"."factura_del_documento_id" is null or "ganaderia"."ventas"."documento_de_venta_id" is not null);