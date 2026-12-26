ALTER TABLE "planilla"."pagos" ADD COLUMN "fecha_de_entrega" date;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD COLUMN "reemplaza_a_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD COLUMN "corregido_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD COLUMN "corregido_por" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD COLUMN "motivo_de_correccion" text;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_reemplaza_fk" FOREIGN KEY ("reemplaza_a_id","empresa_id") REFERENCES "planilla"."pagos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_reemplazo_unico" ON "planilla"."pagos" USING btree ("reemplaza_a_id") WHERE "planilla"."pagos"."reemplaza_a_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_entrega_en_otro_dia" CHECK ("planilla"."pagos"."fecha_de_entrega" is null or "planilla"."pagos"."fecha_de_entrega" <> "planilla"."pagos"."fecha");--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_correccion_completa" CHECK (num_nonnulls("planilla"."pagos"."corregido_en", "planilla"."pagos"."corregido_por", "planilla"."pagos"."motivo_de_correccion") in (0, 3));