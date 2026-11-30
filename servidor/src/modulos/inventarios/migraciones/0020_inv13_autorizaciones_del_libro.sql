CREATE TABLE "inventarios"."autorizaciones_del_libro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero_de_autorizacion" text NOT NULL,
	"fecha_de_autorizacion" date NOT NULL,
	"folio_desde" integer NOT NULL,
	"folio_hasta" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "autorizaciones_del_libro_folios" CHECK ("inventarios"."autorizaciones_del_libro"."folio_desde" >= 1 and "inventarios"."autorizaciones_del_libro"."folio_desde" <= "inventarios"."autorizaciones_del_libro"."folio_hasta")
);
--> statement-breakpoint
ALTER TABLE "inventarios"."autorizaciones_del_libro" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."autorizaciones_del_libro" ADD CONSTRAINT "autorizaciones_del_libro_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."autorizaciones_del_libro" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);