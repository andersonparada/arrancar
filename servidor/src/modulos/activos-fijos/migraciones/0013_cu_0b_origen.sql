ALTER TABLE "activos_fijos"."costos" DROP CONSTRAINT "costos_origen";--> statement-breakpoint
ALTER TABLE "activos_fijos"."activos" ADD COLUMN "modulo_de_origen" text;--> statement-breakpoint
ALTER TABLE "activos_fijos"."activos" ADD COLUMN "origen_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "activos_origen_unico" ON "activos_fijos"."activos" USING btree ("empresa_id","modulo_de_origen","origen_id") WHERE "activos_fijos"."activos"."modulo_de_origen" is not null;--> statement-breakpoint
ALTER TABLE "activos_fijos"."activos" ADD CONSTRAINT "activos_origen_ajeno_completo" CHECK (("activos_fijos"."activos"."modulo_de_origen" is null) = ("activos_fijos"."activos"."origen_id" is null));--> statement-breakpoint
ALTER TABLE "activos_fijos"."activos" ADD CONSTRAINT "activos_modulo_de_origen_largo" CHECK ("activos_fijos"."activos"."modulo_de_origen" is null or char_length(btrim("activos_fijos"."activos"."modulo_de_origen")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "activos_fijos"."costos" ADD CONSTRAINT "costos_origen" CHECK ("activos_fijos"."costos"."origen" in ('linea_de_compra', 'manual', 'saldo_inicial', 'division', 'de_otro_modulo'));