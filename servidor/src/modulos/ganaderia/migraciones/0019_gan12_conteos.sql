CREATE TABLE "ganaderia"."animales_contados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"conteo_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "animales_contados_unico" UNIQUE("conteo_id","animal_id")
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_contados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."conteos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"responsable" text NOT NULL,
	"jornada_id" uuid,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"cerrado_en" timestamp with time zone,
	"observaciones" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conteos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conteos_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "conteos_estado_valido" CHECK ("ganaderia"."conteos"."estado" in ('abierto', 'cerrado', 'anulado')),
	CONSTRAINT "conteos_responsable_largo" CHECK (char_length("ganaderia"."conteos"."responsable") between 1 and 120 and "ganaderia"."conteos"."responsable" = btrim("ganaderia"."conteos"."responsable")),
	CONSTRAINT "conteos_observaciones_largo" CHECK (("ganaderia"."conteos"."observaciones" is null or (char_length("ganaderia"."conteos"."observaciones") between 1 and 500 and "ganaderia"."conteos"."observaciones" = btrim("ganaderia"."conteos"."observaciones")))),
	CONSTRAINT "conteos_cierre_con_estado" CHECK (("ganaderia"."conteos"."estado" <> 'cerrado' or "ganaderia"."conteos"."cerrado_en" is not null) and ("ganaderia"."conteos"."estado" <> 'abierto' or "ganaderia"."conteos"."cerrado_en" is null)),
	CONSTRAINT "conteos_anulacion_completa" CHECK (("ganaderia"."conteos"."estado" = 'anulado') = ("ganaderia"."conteos"."anulado_en" is not null) and ("ganaderia"."conteos"."anulado_en" is not null) = ("ganaderia"."conteos"."anulado_por" is not null) and ("ganaderia"."conteos"."anulado_por" is not null) = ("ganaderia"."conteos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "conteos_motivo_de_anulacion_rango" CHECK ("ganaderia"."conteos"."motivo_de_anulacion" is null or char_length("ganaderia"."conteos"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."conteos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."lineas_de_conteo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"conteo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"parcela_id" uuid,
	"especie" text NOT NULL,
	"lote_id" uuid,
	"categoria" text NOT NULL,
	"propiedad" text NOT NULL,
	"cabezas_contadas" integer NOT NULL,
	"cabezas_en_sistema" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_conteo_corte_unico" UNIQUE NULLS NOT DISTINCT("conteo_id","especie","parcela_id","lote_id","categoria","propiedad"),
	CONSTRAINT "lineas_de_conteo_especie_valida" CHECK ("ganaderia"."lineas_de_conteo"."especie" in ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular')),
	CONSTRAINT "lineas_de_conteo_categoria_de_la_especie" CHECK (("ganaderia"."lineas_de_conteo"."especie", "ganaderia"."lineas_de_conteo"."categoria") in (('bovino', 'ternera'), ('bovino', 'destete_hembra'), ('bovino', 'novilla'), ('bovino', 'vaca'), ('bovino', 'ternero'), ('bovino', 'destete_macho'), ('bovino', 'torete'), ('bovino', 'novillo'), ('bovino', 'toro'), ('bubalino', 'ternera'), ('bubalino', 'destete_hembra'), ('bubalino', 'novilla'), ('bubalino', 'vaca'), ('bubalino', 'ternero'), ('bubalino', 'destete_macho'), ('bubalino', 'torete'), ('bubalino', 'novillo'), ('bubalino', 'toro'))),
	CONSTRAINT "lineas_de_conteo_propiedad_valida" CHECK ("ganaderia"."lineas_de_conteo"."propiedad" in ('propio', 'de_tercero', 'en_sociedad')),
	CONSTRAINT "lineas_de_conteo_cabezas_contadas" CHECK ("ganaderia"."lineas_de_conteo"."cabezas_contadas" >= 0),
	CONSTRAINT "lineas_de_conteo_cabezas_en_sistema" CHECK ("ganaderia"."lineas_de_conteo"."cabezas_en_sistema" is null or "ganaderia"."lineas_de_conteo"."cabezas_en_sistema" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_conteo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_contados" ADD CONSTRAINT "animales_contados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_contados" ADD CONSTRAINT "animales_contados_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id") REFERENCES "ganaderia"."conteos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_contados" ADD CONSTRAINT "animales_contados_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."conteos" ADD CONSTRAINT "conteos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."conteos" ADD CONSTRAINT "conteos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."conteos" ADD CONSTRAINT "conteos_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id","localidad_id") REFERENCES "ganaderia"."conteos"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "animales_contados_animal_idx" ON "ganaderia"."animales_contados" USING btree ("animal_id");--> statement-breakpoint
CREATE INDEX "conteos_lista_idx" ON "ganaderia"."conteos" USING btree ("empresa_id","localidad_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "lineas_de_conteo_conteo_idx" ON "ganaderia"."lineas_de_conteo" USING btree ("conteo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."animales_contados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_conteo_id" ON "ganaderia"."animales_contados" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.conteos p where p.id = animales_contados.conteo_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.conteos p where p.id = animales_contados.conteo_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."conteos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."conteos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."lineas_de_conteo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_conteo_id" ON "ganaderia"."lineas_de_conteo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.conteos p where p.id = lineas_de_conteo.conteo_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.conteos p where p.id = lineas_de_conteo.conteo_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));