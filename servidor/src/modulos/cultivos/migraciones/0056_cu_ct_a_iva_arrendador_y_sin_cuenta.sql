ALTER TABLE "cultivos"."cosechas" DROP CONSTRAINT "cosechas_cuenta_de_otros_ingresos_coherente";--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" DROP CONSTRAINT "cosechas_cuenta_de_otros_ingresos_fk";
--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "iva_no_acreditable" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "arrendador_tercero_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_arrendador_fk" FOREIGN KEY ("arrendador_tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asignaciones_arrendador_idx" ON "cultivos"."asignaciones" USING btree ("arrendador_tercero_id") WHERE "cultivos"."asignaciones"."arrendador_tercero_id" is not null;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" DROP COLUMN "cuenta_de_otros_ingresos_id";--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_iva_no_acreditable_valido" CHECK ("cultivos"."asignaciones"."iva_no_acreditable" >= 0 and "cultivos"."asignaciones"."iva_no_acreditable" <= "cultivos"."asignaciones"."monto");