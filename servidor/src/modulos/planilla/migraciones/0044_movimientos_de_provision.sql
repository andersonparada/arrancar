CREATE TABLE "planilla"."movimientos_de_provision" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"planilla_id" uuid NOT NULL,
	"relacion_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"clase" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"reversa" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "movimientos_de_provision_tipo_valido" CHECK ("planilla"."movimientos_de_provision"."tipo" in ('aguinaldo', 'bono_14', 'vacaciones', 'indemnizacion')),
	CONSTRAINT "movimientos_de_provision_clase_valida" CHECK ("planilla"."movimientos_de_provision"."clase" in ('devengo', 'cargo', 'liberacion')),
	CONSTRAINT "movimientos_de_provision_monto_positivo" CHECK ("planilla"."movimientos_de_provision"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."movimientos_de_provision" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."movimientos_de_provision" ADD CONSTRAINT "movimientos_de_provision_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."movimientos_de_provision" ADD CONSTRAINT "movimientos_de_provision_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."movimientos_de_provision" ADD CONSTRAINT "movimientos_de_provision_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimientos_de_provision_relacion_idx" ON "planilla"."movimientos_de_provision" USING btree ("empresa_id","relacion_id","tipo","fecha");--> statement-breakpoint
CREATE INDEX "movimientos_de_provision_planilla_idx" ON "planilla"."movimientos_de_provision" USING btree ("planilla_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."movimientos_de_provision" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);