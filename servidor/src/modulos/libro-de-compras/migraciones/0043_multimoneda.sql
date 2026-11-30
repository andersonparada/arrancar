ALTER TABLE "libro_de_compras"."documentos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD COLUMN "fecha_del_tipo_de_cambio" date;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD COLUMN "total_en_moneda" numeric(14, 2);--> statement-breakpoint
UPDATE "libro_de_compras"."documentos" SET "total_en_moneda" = "total";--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ALTER COLUMN "total_en_moneda" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."dte_recibidos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."lineas_de_documento" ADD COLUMN "total_en_moneda" numeric(14, 2);--> statement-breakpoint
UPDATE "libro_de_compras"."lineas_de_documento" SET "total_en_moneda" = "total";--> statement-breakpoint
ALTER TABLE "libro_de_compras"."lineas_de_documento" ALTER COLUMN "total_en_moneda" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."dte_recibidos" ADD CONSTRAINT "dte_recibidos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documentos_moneda_idx" ON "libro_de_compras"."documentos" USING btree ("empresa_id","moneda") WHERE "libro_de_compras"."documentos"."moneda" <> 'GTQ';--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_total_en_moneda_positivo" CHECK ("libro_de_compras"."documentos"."total_en_moneda" > 0);--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_quetzales_sin_cambio" CHECK ("libro_de_compras"."documentos"."moneda" <> 'GTQ' or ("libro_de_compras"."documentos"."tipo_de_cambio" = 1 and "libro_de_compras"."documentos"."total_en_moneda" = "libro_de_compras"."documentos"."total" and "libro_de_compras"."documentos"."fecha_del_tipo_de_cambio" is null));--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_extranjera_con_tipo" CHECK ("libro_de_compras"."documentos"."moneda" = 'GTQ' or ("libro_de_compras"."documentos"."tipo_de_cambio" > 0 and "libro_de_compras"."documentos"."fecha_del_tipo_de_cambio" is not null));--> statement-breakpoint
ALTER TABLE "libro_de_compras"."lineas_de_documento" ADD CONSTRAINT "lineas_de_documento_total_en_moneda_positivo" CHECK ("libro_de_compras"."lineas_de_documento"."total_en_moneda" > 0);