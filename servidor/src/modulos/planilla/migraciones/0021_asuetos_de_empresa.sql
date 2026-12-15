CREATE TABLE "planilla"."asuetos_de_empresa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid,
	"nombre" text NOT NULL,
	"repeticion" text NOT NULL,
	"mes" smallint,
	"dia" smallint,
	"fecha" date,
	"medio_dia" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "asuetos_de_empresa_nombre_valido" CHECK (char_length(trim("planilla"."asuetos_de_empresa"."nombre")) between 1 and 80),
	CONSTRAINT "asuetos_de_empresa_repeticion_valida" CHECK ("planilla"."asuetos_de_empresa"."repeticion" in ('anual', 'unica')),
	CONSTRAINT "asuetos_de_empresa_dia_del_anio" CHECK (("planilla"."asuetos_de_empresa"."repeticion" = 'anual') = ("planilla"."asuetos_de_empresa"."mes" is not null and "planilla"."asuetos_de_empresa"."dia" is not null)),
	CONSTRAINT "asuetos_de_empresa_mes_y_dia_validos" CHECK ("planilla"."asuetos_de_empresa"."mes" between 1 and 12 and "planilla"."asuetos_de_empresa"."dia" between 1 and 31),
	CONSTRAINT "asuetos_de_empresa_fecha_de_una_vez" CHECK (("planilla"."asuetos_de_empresa"."repeticion" = 'unica') = ("planilla"."asuetos_de_empresa"."fecha" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_de_empresa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_de_empresa" ADD CONSTRAINT "asuetos_de_empresa_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_de_empresa" ADD CONSTRAINT "asuetos_de_empresa_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asuetos_de_empresa_localidad_idx" ON "planilla"."asuetos_de_empresa" USING btree ("empresa_id","localidad_id") WHERE "planilla"."asuetos_de_empresa"."localidad_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "asuetos_de_empresa_anual_unico" ON "planilla"."asuetos_de_empresa" USING btree ("empresa_id",coalesce("localidad_id", '00000000-0000-0000-0000-000000000000'::uuid),"mes","dia") WHERE "planilla"."asuetos_de_empresa"."repeticion" = 'anual' and "planilla"."asuetos_de_empresa"."activo";--> statement-breakpoint
CREATE UNIQUE INDEX "asuetos_de_empresa_fecha_unica" ON "planilla"."asuetos_de_empresa" USING btree ("empresa_id",coalesce("localidad_id", '00000000-0000-0000-0000-000000000000'::uuid),"fecha") WHERE "planilla"."asuetos_de_empresa"."repeticion" = 'unica' and "planilla"."asuetos_de_empresa"."activo";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."asuetos_de_empresa" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."asuetos_de_empresa" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));