ALTER TABLE "planilla"."entregas_de_anticipos" ADD COLUMN "deshecha_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD COLUMN "deshecha_por" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD COLUMN "motivo_de_deshacer" text;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_deshecha_por_usuarios_id_fk" FOREIGN KEY ("deshecha_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entregas_de_anticipos_deshecha_por_idx" ON "planilla"."entregas_de_anticipos" USING btree ("deshecha_por") WHERE "planilla"."entregas_de_anticipos"."deshecha_por" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_deshecha_completa" CHECK (("planilla"."entregas_de_anticipos"."deshecha_en" is null and "planilla"."entregas_de_anticipos"."deshecha_por" is null and "planilla"."entregas_de_anticipos"."motivo_de_deshacer" is null)
      or ("planilla"."entregas_de_anticipos"."deshecha_en" is not null and "planilla"."entregas_de_anticipos"."deshecha_por" is not null and "planilla"."entregas_de_anticipos"."motivo_de_deshacer" is not null
        and "planilla"."entregas_de_anticipos"."forma" = 'efectivo_de_retiro' and "planilla"."entregas_de_anticipos"."entregado_en" is not null and not "planilla"."entregas_de_anticipos"."vigente"
        and char_length("planilla"."entregas_de_anticipos"."motivo_de_deshacer") between 10 and 300));