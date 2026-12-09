CREATE SCHEMA "ganaderia";
--> statement-breakpoint
CREATE TABLE "ganaderia"."establecimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"cue" text,
	"inscrito_en_maga" boolean DEFAULT false NOT NULL,
	"fecha_de_inscripcion" date,
	"georreferenciado_ante_sat" boolean DEFAULT false NOT NULL,
	"tenencia" text DEFAULT 'propia' NOT NULL,
	"titular_id" uuid,
	"titular" text,
	"especies" text[] NOT NULL,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "establecimientos_localidad_unico" UNIQUE("empresa_id","localidad_id"),
	CONSTRAINT "establecimientos_cue_forma" CHECK ("ganaderia"."establecimientos"."cue" is null or "ganaderia"."establecimientos"."cue" ~ '^[0-9]{13}$'),
	CONSTRAINT "establecimientos_inscripcion" CHECK (("ganaderia"."establecimientos"."inscrito_en_maga") = ("ganaderia"."establecimientos"."fecha_de_inscripcion" is not null)),
	CONSTRAINT "establecimientos_tenencia_valida" CHECK ("ganaderia"."establecimientos"."tenencia" in ('propia', 'arrendada', 'ajena')),
	CONSTRAINT "establecimientos_titular_si_no_es_propia" CHECK ("ganaderia"."establecimientos"."tenencia" = 'propia' or "ganaderia"."establecimientos"."titular" is not null),
	CONSTRAINT "establecimientos_titular_largo" CHECK (("ganaderia"."establecimientos"."titular" is null or (char_length("ganaderia"."establecimientos"."titular") between 1 and 150 and "ganaderia"."establecimientos"."titular" = btrim("ganaderia"."establecimientos"."titular")))),
	CONSTRAINT "establecimientos_observaciones_largo" CHECK (("ganaderia"."establecimientos"."observaciones" is null or (char_length("ganaderia"."establecimientos"."observaciones") between 1 and 500 and "ganaderia"."establecimientos"."observaciones" = btrim("ganaderia"."establecimientos"."observaciones")))),
	CONSTRAINT "establecimientos_especies_validas" CHECK ("ganaderia"."establecimientos"."especies" <@ array['bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular']::text[])
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."establecimientos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."fierros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"numero_de_registro" text,
	"fecha_de_registro" date,
	"registrado_en" text,
	"titular" text,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "fierros_numero_de_registro_unico" UNIQUE("empresa_id","numero_de_registro"),
	CONSTRAINT "fierros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "fierros_nombre_largo" CHECK (("ganaderia"."fierros"."nombre" is null or (char_length("ganaderia"."fierros"."nombre") between 1 and 60 and "ganaderia"."fierros"."nombre" = btrim("ganaderia"."fierros"."nombre")))),
	CONSTRAINT "fierros_numero_de_registro_largo" CHECK (("ganaderia"."fierros"."numero_de_registro" is null or (char_length("ganaderia"."fierros"."numero_de_registro") between 1 and 40 and "ganaderia"."fierros"."numero_de_registro" = btrim("ganaderia"."fierros"."numero_de_registro")))),
	CONSTRAINT "fierros_registrado_en_largo" CHECK (("ganaderia"."fierros"."registrado_en" is null or (char_length("ganaderia"."fierros"."registrado_en") between 1 and 120 and "ganaderia"."fierros"."registrado_en" = btrim("ganaderia"."fierros"."registrado_en")))),
	CONSTRAINT "fierros_titular_largo" CHECK (("ganaderia"."fierros"."titular" is null or (char_length("ganaderia"."fierros"."titular") between 1 and 150 and "ganaderia"."fierros"."titular" = btrim("ganaderia"."fierros"."titular"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."productos_sanitarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"principio_activo" text,
	"dias_de_retiro_de_leche" smallint DEFAULT 0 NOT NULL,
	"dias_de_retiro_de_carne" smallint DEFAULT 0 NOT NULL,
	"dosis_sugerida" numeric(10, 3),
	"unidad_de_dosis" text,
	"articulo_id" uuid,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "productos_sanitarios_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "productos_sanitarios_nombre_largo" CHECK (("ganaderia"."productos_sanitarios"."nombre" is null or (char_length("ganaderia"."productos_sanitarios"."nombre") between 1 and 120 and "ganaderia"."productos_sanitarios"."nombre" = btrim("ganaderia"."productos_sanitarios"."nombre")))),
	CONSTRAINT "productos_sanitarios_principio_activo_largo" CHECK (("ganaderia"."productos_sanitarios"."principio_activo" is null or (char_length("ganaderia"."productos_sanitarios"."principio_activo") between 1 and 120 and "ganaderia"."productos_sanitarios"."principio_activo" = btrim("ganaderia"."productos_sanitarios"."principio_activo")))),
	CONSTRAINT "productos_sanitarios_tipo_valido" CHECK ("ganaderia"."productos_sanitarios"."tipo" in ('vacuna', 'desparasitante', 'antibiotico', 'antiinflamatorio', 'vitamina', 'hormonal', 'otro')),
	CONSTRAINT "productos_sanitarios_retiro_de_leche" CHECK ("ganaderia"."productos_sanitarios"."dias_de_retiro_de_leche" between 0 and 365),
	CONSTRAINT "productos_sanitarios_retiro_de_carne" CHECK ("ganaderia"."productos_sanitarios"."dias_de_retiro_de_carne" between 0 and 365),
	CONSTRAINT "productos_sanitarios_dosis_positiva" CHECK ("ganaderia"."productos_sanitarios"."dosis_sugerida" is null or "ganaderia"."productos_sanitarios"."dosis_sugerida" > 0),
	CONSTRAINT "productos_sanitarios_unidad_valida" CHECK ("ganaderia"."productos_sanitarios"."unidad_de_dosis" is null or "ganaderia"."productos_sanitarios"."unidad_de_dosis" in ('ml', 'cc', 'g', 'mg', 'dosis', 'tableta', 'otra')),
	CONSTRAINT "productos_sanitarios_dosis_con_unidad" CHECK (("ganaderia"."productos_sanitarios"."dosis_sugerida" is null) = ("ganaderia"."productos_sanitarios"."unidad_de_dosis" is null))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."productos_sanitarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."razas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"especie" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "razas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "razas_nombre_largo" CHECK (("ganaderia"."razas"."nombre" is null or (char_length("ganaderia"."razas"."nombre") between 1 and 60 and "ganaderia"."razas"."nombre" = btrim("ganaderia"."razas"."nombre")))),
	CONSTRAINT "razas_especie_valida" CHECK ("ganaderia"."razas"."especie" in ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular'))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."razas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."establecimientos" ADD CONSTRAINT "establecimientos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."establecimientos" ADD CONSTRAINT "establecimientos_titular_id_terceros_id_fk" FOREIGN KEY ("titular_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."establecimientos" ADD CONSTRAINT "establecimientos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros" ADD CONSTRAINT "fierros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."productos_sanitarios" ADD CONSTRAINT "productos_sanitarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."productos_sanitarios" ADD CONSTRAINT "productos_sanitarios_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."razas" ADD CONSTRAINT "razas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "establecimientos_cue_unico" ON "ganaderia"."establecimientos" USING btree ("empresa_id","cue") WHERE "ganaderia"."establecimientos"."cue" is not null;--> statement-breakpoint
CREATE INDEX "establecimientos_titular_idx" ON "ganaderia"."establecimientos" USING btree ("titular_id") WHERE "ganaderia"."establecimientos"."titular_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "fierros_nombre_unico" ON "ganaderia"."fierros" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "productos_sanitarios_nombre_unico" ON "ganaderia"."productos_sanitarios" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "productos_sanitarios_articulo_unico" ON "ganaderia"."productos_sanitarios" USING btree ("empresa_id","articulo_id") WHERE "ganaderia"."productos_sanitarios"."articulo_id" is not null;--> statement-breakpoint
CREATE INDEX "productos_sanitarios_articulo_idx" ON "ganaderia"."productos_sanitarios" USING btree ("articulo_id") WHERE "ganaderia"."productos_sanitarios"."articulo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "razas_nombre_unico" ON "ganaderia"."razas" USING btree ("empresa_id","especie",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."establecimientos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."establecimientos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."fierros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."productos_sanitarios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."razas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);