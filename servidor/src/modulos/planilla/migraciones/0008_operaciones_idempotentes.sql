CREATE TABLE "planilla"."operaciones_idempotentes" (
	"empresa_id" uuid NOT NULL,
	"clave" uuid NOT NULL,
	"operacion" text NOT NULL,
	"resultado" jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "operaciones_idempotentes_empresa_id_clave_pk" PRIMARY KEY("empresa_id","clave")
);
--> statement-breakpoint
ALTER TABLE "planilla"."operaciones_idempotentes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."operaciones_idempotentes" ADD CONSTRAINT "operaciones_idempotentes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."operaciones_idempotentes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);