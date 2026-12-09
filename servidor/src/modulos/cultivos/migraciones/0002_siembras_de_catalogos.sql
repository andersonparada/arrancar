CREATE TABLE "cultivos"."siembras_de_catalogos" (
	"empresa_id" uuid NOT NULL,
	"catalogo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "siembras_de_catalogos_pk" PRIMARY KEY("empresa_id","catalogo")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."siembras_de_catalogos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."siembras_de_catalogos" ADD CONSTRAINT "siembras_de_catalogos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."siembras_de_catalogos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
INSERT INTO "cultivos"."siembras_de_catalogos" ("empresa_id", "catalogo")
SELECT DISTINCT "empresa_id", 'rubros' FROM "cultivos"."rubros"
UNION SELECT DISTINCT "empresa_id", 'destinos' FROM "cultivos"."destinos"
UNION SELECT DISTINCT "empresa_id", 'cultivos' FROM "cultivos"."cultivos";
