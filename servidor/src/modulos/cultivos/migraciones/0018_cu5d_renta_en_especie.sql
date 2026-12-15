ALTER TABLE "cultivos"."asignaciones" DROP CONSTRAINT "asignaciones_origen_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" DROP CONSTRAINT "asignaciones_llaves_de_su_origen";--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "contrato_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "mes" date;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "cantidad" numeric(14, 4);--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "articulo_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "valor_unitario" numeric(15, 6);--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_contrato_fk" FOREIGN KEY ("contrato_id","empresa_id","localidad_id") REFERENCES "parcelas"."contratos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "asignaciones_renta_unica" ON "cultivos"."asignaciones" USING btree ("contrato_id","mes",coalesce("ciclo_id", "localidad_id")) WHERE "cultivos"."asignaciones"."estado" = 'vigente' and "cultivos"."asignaciones"."origen" = 'renta_en_especie';--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_datos_de_renta" CHECK (("cultivos"."asignaciones"."origen" = 'renta_en_especie' and "cultivos"."asignaciones"."contrato_id" is not null and "cultivos"."asignaciones"."mes" is not null and "cultivos"."asignaciones"."cantidad" > 0
        and "cultivos"."asignaciones"."articulo_id" is not null and "cultivos"."asignaciones"."valor_unitario" > 0 and extract(day from "cultivos"."asignaciones"."mes") = 1)
      or ("cultivos"."asignaciones"."origen" <> 'renta_en_especie' and "cultivos"."asignaciones"."contrato_id" is null and "cultivos"."asignaciones"."mes" is null and "cultivos"."asignaciones"."cantidad" is null
        and "cultivos"."asignaciones"."articulo_id" is null and "cultivos"."asignaciones"."valor_unitario" is null));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_origen_valido" CHECK ("cultivos"."asignaciones"."origen" in ('linea_de_compra', 'movimiento_bancario', 'renta_en_especie'));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_llaves_de_su_origen" CHECK (("cultivos"."asignaciones"."origen" = 'linea_de_compra' and "cultivos"."asignaciones"."linea_de_documento_id" is not null and "cultivos"."asignaciones"."documento_de_compra_id" is not null
        and "cultivos"."asignaciones"."concepto_de_gasto_id" is not null and "cultivos"."asignaciones"."movimiento_bancario_id" is null and "cultivos"."asignaciones"."concepto_bancario_id" is null)
      or ("cultivos"."asignaciones"."origen" = 'movimiento_bancario' and "cultivos"."asignaciones"."movimiento_bancario_id" is not null and "cultivos"."asignaciones"."concepto_bancario_id" is not null
        and "cultivos"."asignaciones"."linea_de_documento_id" is null and "cultivos"."asignaciones"."documento_de_compra_id" is null and "cultivos"."asignaciones"."concepto_de_gasto_id" is null)
      or ("cultivos"."asignaciones"."origen" = 'renta_en_especie' and "cultivos"."asignaciones"."linea_de_documento_id" is null and "cultivos"."asignaciones"."documento_de_compra_id" is null
        and "cultivos"."asignaciones"."concepto_de_gasto_id" is null and "cultivos"."asignaciones"."movimiento_bancario_id" is null and "cultivos"."asignaciones"."concepto_bancario_id" is null));