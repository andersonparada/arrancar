DROP INDEX "cuentas_por_cobrar"."aplicaciones_de_abonos_cargo_idx";--> statement-breakpoint
DROP INDEX "cuentas_por_cobrar"."aplicaciones_de_cobros_cargo_idx";--> statement-breakpoint
DROP INDEX "cuentas_por_cobrar"."retenciones_aplicadas_cargo_idx";--> statement-breakpoint
CREATE INDEX "aplicaciones_de_abonos_cargo_idx" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" USING btree ("cargo_id");--> statement-breakpoint
CREATE INDEX "aplicaciones_de_cobros_cargo_idx" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("cargo_id");--> statement-breakpoint
CREATE INDEX "retenciones_aplicadas_cargo_idx" ON "cuentas_por_cobrar"."retenciones_aplicadas" USING btree ("cargo_id");