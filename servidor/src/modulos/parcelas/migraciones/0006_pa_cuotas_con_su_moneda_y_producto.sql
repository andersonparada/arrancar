ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "moneda" text;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "producto" text;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD COLUMN "unidad_de_especie" text;--> statement-breakpoint
UPDATE "parcelas"."cuotas_de_renta" AS c SET
	"moneda" = CASE WHEN k."forma_de_renta" = 'dinero' THEN k."moneda" END,
	"producto" = CASE WHEN k."forma_de_renta" <> 'dinero' THEN k."producto" END,
	"unidad_de_especie" = CASE WHEN k."forma_de_renta" = 'especie_cantidad' THEN k."unidad_de_especie" END
FROM "parcelas"."contratos" AS k WHERE k."id" = c."contrato_id";
