ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "forma_de_renta" text;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "porcentaje_de_cosecha" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "moneda" text;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "producto" text;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "unidad_de_especie" text;--> statement-breakpoint
UPDATE "parcelas"."cuotas_de_renta" AS c SET
	"forma_de_renta" = k."forma_de_renta",
	"porcentaje_de_cosecha" = CASE WHEN k."forma_de_renta" = 'especie_porcentaje' THEN k."porcentaje_de_cosecha" END,
	"moneda" = CASE WHEN k."forma_de_renta" = 'dinero' THEN k."moneda" END,
	"producto" = CASE WHEN k."forma_de_renta" <> 'dinero' THEN k."producto" END,
	"unidad_de_especie" = CASE WHEN k."forma_de_renta" = 'especie_cantidad' THEN k."unidad_de_especie" END
FROM "parcelas"."contratos" AS k WHERE k."id" = c."contrato_id";--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ALTER COLUMN "forma_de_renta" SET NOT NULL;
