-- CXC-1s: origen «sin_auxiliar» y día en que el documento entró a la cartera. Va detrás de la 0020 (VCJ-4j).
ALTER TABLE "cuentas_por_cobrar"."documentos" DROP CONSTRAINT "documentos_documento_unico";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" DROP CONSTRAINT "documentos_libro_segun_origen";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD COLUMN "ingresado_el" date;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_documento_unico" ON "cuentas_por_cobrar"."documentos" USING btree ("documento_id") WHERE "cuentas_por_cobrar"."documentos"."origen" = 'libro_de_ventas';--> statement-breakpoint
CREATE INDEX "documentos_documento_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("documento_id") WHERE "cuentas_por_cobrar"."documentos"."documento_id" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_ingresado_segun_origen" CHECK (("cuentas_por_cobrar"."documentos"."origen" = 'sin_auxiliar') = ("cuentas_por_cobrar"."documentos"."ingresado_el" is not null));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_libro_segun_origen" CHECK (("cuentas_por_cobrar"."documentos"."origen" in ('libro_de_ventas', 'sin_auxiliar')) = ("cuentas_por_cobrar"."documentos"."documento_id" is not null));