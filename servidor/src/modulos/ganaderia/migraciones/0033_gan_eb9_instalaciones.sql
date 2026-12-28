CREATE TABLE "ganaderia"."instalaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"capacidad" integer,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "instalaciones_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "instalaciones_nombre_largo" CHECK (("ganaderia"."instalaciones"."nombre" is null or (char_length("ganaderia"."instalaciones"."nombre") between 1 and 80 and "ganaderia"."instalaciones"."nombre" = btrim("ganaderia"."instalaciones"."nombre")))),
	CONSTRAINT "instalaciones_tipo_valido" CHECK ("ganaderia"."instalaciones"."tipo" in ('corral', 'galpon', 'porqueriza', 'maternidad', 'precebo', 'aprisco', 'caballeriza', 'establo', 'otro')),
	CONSTRAINT "instalaciones_capacidad_positiva" CHECK ("ganaderia"."instalaciones"."capacidad" is null or "ganaderia"."instalaciones"."capacidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."instalaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "instalacion_id" uuid;--> statement-breakpoint
ALTER TABLE "ganaderia"."instalaciones" ADD CONSTRAINT "instalaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."instalaciones" ADD CONSTRAINT "instalaciones_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "instalaciones_nombre_unico" ON "ganaderia"."instalaciones" USING btree ("empresa_id","localidad_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_instalacion_fk" FOREIGN KEY ("instalacion_id","empresa_id","localidad_id") REFERENCES "ganaderia"."instalaciones"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lotes_instalacion_idx" ON "ganaderia"."lotes" USING btree ("instalacion_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."instalaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."instalaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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