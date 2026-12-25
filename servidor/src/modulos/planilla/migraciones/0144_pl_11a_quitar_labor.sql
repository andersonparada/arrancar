ALTER TABLE "planilla"."costos_de_recibo" DROP CONSTRAINT "costos_de_recibo_labor_con_cultivos";--> statement-breakpoint
DROP INDEX "planilla"."costos_de_recibo_labor_idx";--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" DROP COLUMN "labor_id";