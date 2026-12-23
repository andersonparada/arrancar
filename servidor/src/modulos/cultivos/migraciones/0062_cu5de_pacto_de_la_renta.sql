ALTER TABLE "cultivos"."asignaciones" DROP CONSTRAINT "asignaciones_datos_de_renta";--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "forma_de_renta" text;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "periodicidad" text;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "porcentaje_de_cosecha" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "unidad" text;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD COLUMN "una_vez_por_ciclo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Las rentas que ya existen toman lo pactado de su contrato como está hoy: no se guardó de otro modo.
UPDATE "cultivos"."asignaciones" AS a
SET "forma_de_renta" = c."forma_de_renta",
	"periodicidad" = c."periodicidad",
	"porcentaje_de_cosecha" = c."porcentaje_de_cosecha",
	"unidad" = CASE c."forma_de_renta" WHEN 'especie_cantidad' THEN c."unidad_de_especie" ELSE btrim(u."nombre") END
FROM "parcelas"."contratos" AS c, "inventarios"."articulos" AS t, "inventarios"."unidades" AS u
WHERE a."origen" = 'renta_en_especie'
	AND c."id" = a."contrato_id" AND c."forma_de_renta" IN ('especie_cantidad', 'especie_porcentaje')
	AND t."id" = a."articulo_id" AND u."id" = t."unidad_base_id";--> statement-breakpoint
DO $$
DECLARE
	cuantas integer;
BEGIN
	SELECT count(*) INTO cuantas FROM "cultivos"."asignaciones"
	WHERE "origen" = 'renta_en_especie' AND "estado" = 'vigente'
		AND ("forma_de_renta" IS NULL
			OR ("ciclo_id" IS NULL AND ("forma_de_renta" = 'especie_porcentaje' OR "periodicidad" = 'por_cosecha')));
	IF cuantas > 0 THEN
		RAISE EXCEPTION 'No se puede aplicar la migración: hay % rentas en especie vigentes en la bolsa común que dependen de la cosecha, o de un contrato que ya no paga en especie. Anúlelas en Cultivos con la versión anterior y vuelva a migrar.', cuantas;
	END IF;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX "asignaciones_una_vez_por_ciclo" ON "cultivos"."asignaciones" USING btree ("contrato_id","ciclo_id") WHERE "cultivos"."asignaciones"."estado" = 'vigente' and "cultivos"."asignaciones"."una_vez_por_ciclo";--> statement-breakpoint
CREATE INDEX "asignaciones_contrato_idx" ON "cultivos"."asignaciones" USING btree ("contrato_id","mes") WHERE "cultivos"."asignaciones"."contrato_id" is not null;--> statement-breakpoint
CREATE INDEX "asignaciones_articulo_idx" ON "cultivos"."asignaciones" USING btree ("articulo_id") WHERE "cultivos"."asignaciones"."articulo_id" is not null;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_forma_de_renta_valida" CHECK ("cultivos"."asignaciones"."forma_de_renta" is null or "cultivos"."asignaciones"."forma_de_renta" in ('especie_cantidad', 'especie_porcentaje'));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_periodicidad_valida" CHECK ("cultivos"."asignaciones"."periodicidad" is null or "cultivos"."asignaciones"."periodicidad" in ('mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'por_cosecha', 'unica'));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_porcentaje_de_la_renta" CHECK (coalesce("cultivos"."asignaciones"."forma_de_renta" = 'especie_porcentaje', false) = ("cultivos"."asignaciones"."porcentaje_de_cosecha" is not null)
        and ("cultivos"."asignaciones"."porcentaje_de_cosecha" is null or ("cultivos"."asignaciones"."porcentaje_de_cosecha" > 0 and "cultivos"."asignaciones"."porcentaje_de_cosecha" <= 100)));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_unidad_valida" CHECK (("cultivos"."asignaciones"."unidad" is null or (char_length("cultivos"."asignaciones"."unidad") between 1 and 40 and "cultivos"."asignaciones"."unidad" = btrim("cultivos"."asignaciones"."unidad"))));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_ciclo_de_la_renta" CHECK ("cultivos"."asignaciones"."estado" = 'anulada' or "cultivos"."asignaciones"."ciclo_id" is not null
        or not coalesce("cultivos"."asignaciones"."forma_de_renta" = 'especie_porcentaje' or "cultivos"."asignaciones"."periodicidad" = 'por_cosecha', false));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_una_vez_por_ciclo_valida" CHECK (not "cultivos"."asignaciones"."una_vez_por_ciclo" or ("cultivos"."asignaciones"."ciclo_id" is not null and coalesce("cultivos"."asignaciones"."forma_de_renta" = 'especie_porcentaje', false)));--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_datos_de_renta" CHECK (coalesce("cultivos"."asignaciones"."origen" = 'renta_en_especie' and "cultivos"."asignaciones"."contrato_id" is not null and "cultivos"."asignaciones"."mes" is not null
        and extract(day from "cultivos"."asignaciones"."mes") = 1 and "cultivos"."asignaciones"."cantidad" > 0 and "cultivos"."asignaciones"."articulo_id" is not null and "cultivos"."asignaciones"."valor_unitario" > 0
        and ("cultivos"."asignaciones"."estado" = 'anulada' or ("cultivos"."asignaciones"."forma_de_renta" is not null and "cultivos"."asignaciones"."periodicidad" is not null and "cultivos"."asignaciones"."unidad" is not null)), false)
      or ("cultivos"."asignaciones"."origen" <> 'renta_en_especie' and "cultivos"."asignaciones"."contrato_id" is null and "cultivos"."asignaciones"."mes" is null and "cultivos"."asignaciones"."cantidad" is null
        and "cultivos"."asignaciones"."articulo_id" is null and "cultivos"."asignaciones"."valor_unitario" is null and "cultivos"."asignaciones"."forma_de_renta" is null
        and "cultivos"."asignaciones"."periodicidad" is null and "cultivos"."asignaciones"."unidad" is null));