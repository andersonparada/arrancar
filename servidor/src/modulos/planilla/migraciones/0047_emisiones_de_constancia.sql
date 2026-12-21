CREATE TABLE "planilla"."emisiones_de_constancia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid DEFAULT nullif(current_setting('app.empresa_id', true), '')::uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"version_del_texto" smallint NOT NULL,
	"primera_emision_en" timestamp with time zone DEFAULT now() NOT NULL,
	"impresiones" integer DEFAULT 1 NOT NULL,
	"ordinaria_citada_numero" integer,
	"ordinaria_citada_anio" smallint,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "emisiones_de_constancia_unica" UNIQUE("recibo_id"),
	CONSTRAINT "emisiones_de_constancia_valida" CHECK ("planilla"."emisiones_de_constancia"."version_del_texto" >= 1 and "planilla"."emisiones_de_constancia"."impresiones" >= 1),
	CONSTRAINT "emisiones_de_constancia_ordinaria_completa" CHECK (("planilla"."emisiones_de_constancia"."ordinaria_citada_numero" is null) = ("planilla"."emisiones_de_constancia"."ordinaria_citada_anio" is null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."emisiones_de_constancia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."emisiones_de_constancia" ADD CONSTRAINT "emisiones_de_constancia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."emisiones_de_constancia" ADD CONSTRAINT "emisiones_de_constancia_recibo_id_recibos_id_fk" FOREIGN KEY ("recibo_id") REFERENCES "planilla"."recibos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "emisiones_de_constancia_empresa_idx" ON "planilla"."emisiones_de_constancia" USING btree ("empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."emisiones_de_constancia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);