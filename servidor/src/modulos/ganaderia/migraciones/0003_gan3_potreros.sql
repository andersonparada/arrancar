CREATE TABLE "ganaderia"."potreros" (
	"parcela_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"tipo_de_pasto" text,
	"fuente_de_agua" text,
	"capacidad_ua" numeric(7, 2),
	"dias_de_descanso" smallint,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "potreros_pkey" PRIMARY KEY("parcela_id","empresa_id"),
	CONSTRAINT "potreros_pasto_largo" CHECK (("ganaderia"."potreros"."tipo_de_pasto" is null or (char_length("ganaderia"."potreros"."tipo_de_pasto") between 1 and 80 and "ganaderia"."potreros"."tipo_de_pasto" = btrim("ganaderia"."potreros"."tipo_de_pasto")))),
	CONSTRAINT "potreros_agua_largo" CHECK (("ganaderia"."potreros"."fuente_de_agua" is null or (char_length("ganaderia"."potreros"."fuente_de_agua") between 1 and 80 and "ganaderia"."potreros"."fuente_de_agua" = btrim("ganaderia"."potreros"."fuente_de_agua")))),
	CONSTRAINT "potreros_observaciones_largo" CHECK (("ganaderia"."potreros"."observaciones" is null or (char_length("ganaderia"."potreros"."observaciones") between 1 and 500 and "ganaderia"."potreros"."observaciones" = btrim("ganaderia"."potreros"."observaciones")))),
	CONSTRAINT "potreros_capacidad_positiva" CHECK ("ganaderia"."potreros"."capacidad_ua" is null or "ganaderia"."potreros"."capacidad_ua" > 0),
	CONSTRAINT "potreros_descanso_rango" CHECK ("ganaderia"."potreros"."dias_de_descanso" is null or "ganaderia"."potreros"."dias_de_descanso" between 1 and 365)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."potreros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."potreros" ADD CONSTRAINT "potreros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."potreros" ADD CONSTRAINT "potreros_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."potreros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."potreros" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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