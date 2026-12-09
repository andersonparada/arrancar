CREATE TABLE "cuentas_por_cobrar"."depositos_de_efectivo_recibos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"deposito_id" uuid NOT NULL,
	"cobro_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "depositos_de_efectivo_recibos_unico" UNIQUE("deposito_id","cobro_id"),
	CONSTRAINT "depositos_de_efectivo_recibos_monto_positivo" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo_recibos"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo_recibos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo_recibos" ADD CONSTRAINT "depositos_de_efectivo_recibos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo_recibos" ADD CONSTRAINT "depositos_de_efectivo_recibos_deposito_fk" FOREIGN KEY ("deposito_id","empresa_id") REFERENCES "cuentas_por_cobrar"."depositos_de_efectivo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo_recibos" ADD CONSTRAINT "depositos_de_efectivo_recibos_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "depositos_de_efectivo_recibos_cobro_idx" ON "cuentas_por_cobrar"."depositos_de_efectivo_recibos" USING btree ("cobro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."depositos_de_efectivo_recibos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
-- CXC-3d: los depósitos vigentes que ya existían (liga viva en `cobros.deposito_de_efectivo_id`) pasan a la liga histórica.
-- Los anulados antes de esta migración ya soltaron sus recibos y no se pueden reconstruir. Repetible.
INSERT INTO "cuentas_por_cobrar"."depositos_de_efectivo_recibos" ("empresa_id", "deposito_id", "cobro_id", "monto")
SELECT c."empresa_id", c."deposito_de_efectivo_id", c."id", c."monto"
FROM "cuentas_por_cobrar"."cobros" c
WHERE c."deposito_de_efectivo_id" IS NOT NULL
ON CONFLICT DO NOTHING;
