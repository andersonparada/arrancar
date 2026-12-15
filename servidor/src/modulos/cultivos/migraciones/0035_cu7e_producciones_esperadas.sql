CREATE TABLE "cultivos"."producciones_esperadas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "producciones_esperadas_unica" UNIQUE("ciclo_id","articulo_id"),
	CONSTRAINT "producciones_esperadas_cantidad_valida" CHECK ("cultivos"."producciones_esperadas"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."producciones_esperadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."producciones_esperadas" ADD CONSTRAINT "producciones_esperadas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."producciones_esperadas" ADD CONSTRAINT "producciones_esperadas_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."producciones_esperadas" ADD CONSTRAINT "producciones_esperadas_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "producciones_esperadas_articulo_idx" ON "cultivos"."producciones_esperadas" USING btree ("articulo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."producciones_esperadas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."producciones_esperadas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));