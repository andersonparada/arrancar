ALTER TABLE "bancos"."solicitudes" DROP CONSTRAINT "solicitudes_acumulado_incluye_el_monto";--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD COLUMN "isr_constancia_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
-- Lo existente se comparaba con el monto tal cual (el umbral era el monto): el equivalente queda igual al monto.
UPDATE "bancos"."solicitudes" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_isr_de_la_constancia_valido" CHECK ("bancos"."movimientos"."isr_constancia_en_quetzales" is null or ("bancos"."movimientos"."interes_bruto" is not null and "bancos"."movimientos"."isr_constancia_en_quetzales" >= 0));--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_monto_en_quetzales_positivo" CHECK ("bancos"."solicitudes"."monto_en_quetzales" > 0);--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_acumulado_incluye_el_monto" CHECK ("bancos"."solicitudes"."acumulado_al_solicitar" >= "bancos"."solicitudes"."monto_en_quetzales");