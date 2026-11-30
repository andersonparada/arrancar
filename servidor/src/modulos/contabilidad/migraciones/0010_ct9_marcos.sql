CREATE TABLE "contabilidad"."marcos" (
	"empresa_id" uuid NOT NULL,
	"desde_ejercicio" smallint NOT NULL,
	"marco" text NOT NULL,
	"edicion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "marcos_pkey" PRIMARY KEY("empresa_id","desde_ejercicio"),
	CONSTRAINT "marcos_marco_valido" CHECK ("contabilidad"."marcos"."marco" in ('niif_pymes', 'base_fiscal')),
	CONSTRAINT "marcos_edicion_valida" CHECK ("contabilidad"."marcos"."edicion" is null or "contabilidad"."marcos"."edicion" in ('2015', '2025')),
	CONSTRAINT "marcos_edicion_segun_marco" CHECK (("contabilidad"."marcos"."marco" = 'niif_pymes') = ("contabilidad"."marcos"."edicion" is not null)),
	CONSTRAINT "marcos_ejercicio_valido" CHECK ("contabilidad"."marcos"."desde_ejercicio" between 2000 and 2200)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."marcos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."marcos" ADD CONSTRAINT "marcos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."marcos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);