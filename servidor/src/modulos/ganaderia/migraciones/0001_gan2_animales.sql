CREATE TABLE "ganaderia"."animales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"arete" text,
	"diio" text,
	"nombre" text,
	"especie" text NOT NULL,
	"sexo" text NOT NULL,
	"castrado" boolean DEFAULT false NOT NULL,
	"raza_id" uuid,
	"detalle_de_raza" text,
	"fecha_de_nacimiento" date,
	"nacimiento_estimado" boolean DEFAULT false NOT NULL,
	"madre_id" uuid,
	"padre_id" uuid,
	"padre_externo" text,
	"proposito" text NOT NULL,
	"categoria" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"parcela_id" uuid,
	"lote_id" uuid,
	"origen" text NOT NULL,
	"propiedad" text DEFAULT 'propio' NOT NULL,
	"fecha_de_alta" date NOT NULL,
	"parto_id" uuid,
	"compra_id" uuid,
	"detalle_de_origen" text,
	"registro_genealogico" text,
	"estado" text DEFAULT 'en_hato' NOT NULL,
	"baja_id" uuid,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "animales_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "animales_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "animales_arete_forma" CHECK ("ganaderia"."animales"."arete" is null or "ganaderia"."animales"."arete" ~ '^[A-Z0-9-]{1,20}$'),
	CONSTRAINT "animales_diio_forma" CHECK ("ganaderia"."animales"."diio" is null or "ganaderia"."animales"."diio" ~ '^[0-9]{6,15}$'),
	CONSTRAINT "animales_arete_obligatorio" CHECK ("ganaderia"."animales"."arete" is not null or "ganaderia"."animales"."origen" = 'nacimiento'),
	CONSTRAINT "animales_nombre_largo" CHECK (("ganaderia"."animales"."nombre" is null or (char_length("ganaderia"."animales"."nombre") between 1 and 60 and "ganaderia"."animales"."nombre" = btrim("ganaderia"."animales"."nombre")))),
	CONSTRAINT "animales_detalle_de_raza_largo" CHECK (("ganaderia"."animales"."detalle_de_raza" is null or (char_length("ganaderia"."animales"."detalle_de_raza") between 1 and 80 and "ganaderia"."animales"."detalle_de_raza" = btrim("ganaderia"."animales"."detalle_de_raza")))),
	CONSTRAINT "animales_padre_externo_largo" CHECK (("ganaderia"."animales"."padre_externo" is null or (char_length("ganaderia"."animales"."padre_externo") between 1 and 120 and "ganaderia"."animales"."padre_externo" = btrim("ganaderia"."animales"."padre_externo")))),
	CONSTRAINT "animales_detalle_de_origen_largo" CHECK (("ganaderia"."animales"."detalle_de_origen" is null or (char_length("ganaderia"."animales"."detalle_de_origen") between 1 and 200 and "ganaderia"."animales"."detalle_de_origen" = btrim("ganaderia"."animales"."detalle_de_origen")))),
	CONSTRAINT "animales_registro_genealogico_largo" CHECK (("ganaderia"."animales"."registro_genealogico" is null or (char_length("ganaderia"."animales"."registro_genealogico") between 1 and 60 and "ganaderia"."animales"."registro_genealogico" = btrim("ganaderia"."animales"."registro_genealogico")))),
	CONSTRAINT "animales_observaciones_largo" CHECK (("ganaderia"."animales"."observaciones" is null or (char_length("ganaderia"."animales"."observaciones") between 1 and 500 and "ganaderia"."animales"."observaciones" = btrim("ganaderia"."animales"."observaciones")))),
	CONSTRAINT "animales_detalle_de_origen_en_otra" CHECK ("ganaderia"."animales"."origen" <> 'otra' or "ganaderia"."animales"."detalle_de_origen" is not null),
	CONSTRAINT "animales_especie_valida" CHECK ("ganaderia"."animales"."especie" in ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'equino', 'asnal', 'mular')),
	CONSTRAINT "animales_sexo_valido" CHECK ("ganaderia"."animales"."sexo" in ('hembra', 'macho')),
	CONSTRAINT "animales_proposito_valido" CHECK ("ganaderia"."animales"."proposito" in ('cria', 'leche', 'doble_proposito', 'engorde', 'trabajo', 'reproductor', 'descarte')),
	CONSTRAINT "animales_origen_valido" CHECK ("ganaderia"."animales"."origen" in ('inventario_inicial', 'otra', 'recibido_de_tercero')),
	CONSTRAINT "animales_propiedad_valida" CHECK ("ganaderia"."animales"."propiedad" in ('propio', 'de_tercero', 'en_sociedad')),
	CONSTRAINT "animales_estado_valido" CHECK ("ganaderia"."animales"."estado" in ('en_hato', 'dado_de_baja')),
	CONSTRAINT "animales_categoria_de_la_especie" CHECK (("ganaderia"."animales"."especie", "ganaderia"."animales"."categoria") in (('bovino', 'ternera'), ('bovino', 'destete_hembra'), ('bovino', 'novilla'), ('bovino', 'vaca'), ('bovino', 'ternero'), ('bovino', 'destete_macho'), ('bovino', 'torete'), ('bovino', 'novillo'), ('bovino', 'toro'), ('bubalino', 'ternera'), ('bubalino', 'destete_hembra'), ('bubalino', 'novilla'), ('bubalino', 'vaca'), ('bubalino', 'ternero'), ('bubalino', 'destete_macho'), ('bubalino', 'torete'), ('bubalino', 'novillo'), ('bubalino', 'toro'))),
	CONSTRAINT "animales_castrado_solo_machos" CHECK (not "ganaderia"."animales"."castrado" or "ganaderia"."animales"."sexo" = 'macho'),
	CONSTRAINT "animales_nacimiento_estimado_con_fecha" CHECK (not "ganaderia"."animales"."nacimiento_estimado" or "ganaderia"."animales"."fecha_de_nacimiento" is not null),
	CONSTRAINT "animales_alta_despues_del_nacimiento" CHECK ("ganaderia"."animales"."fecha_de_nacimiento" is null or "ganaderia"."animales"."fecha_de_alta" >= "ganaderia"."animales"."fecha_de_nacimiento"),
	CONSTRAINT "animales_madre_no_es_ella" CHECK ("ganaderia"."animales"."madre_id" is null or "ganaderia"."animales"."madre_id" <> "ganaderia"."animales"."id"),
	CONSTRAINT "animales_padre_no_es_el" CHECK ("ganaderia"."animales"."padre_id" is null or "ganaderia"."animales"."padre_id" <> "ganaderia"."animales"."id"),
	CONSTRAINT "animales_padre_unico" CHECK ("ganaderia"."animales"."padre_id" is null or "ganaderia"."animales"."padre_externo" is null),
	CONSTRAINT "animales_nacimiento_con_parto" CHECK (("ganaderia"."animales"."origen" = 'nacimiento') = ("ganaderia"."animales"."parto_id" is not null)),
	CONSTRAINT "animales_compra_con_compra" CHECK (("ganaderia"."animales"."origen" = 'compra') = ("ganaderia"."animales"."compra_id" is not null)),
	CONSTRAINT "animales_baja_con_estado" CHECK (("ganaderia"."animales"."estado" = 'dado_de_baja') = ("ganaderia"."animales"."baja_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."categorias_de_animales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"desde" date NOT NULL,
	"hasta" date,
	"categoria" text NOT NULL,
	"proposito" text NOT NULL,
	"motivo" text NOT NULL,
	"evento_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "categorias_de_animales_vigencia" CHECK ("ganaderia"."categorias_de_animales"."hasta" is null or "ganaderia"."categorias_de_animales"."hasta" >= "ganaderia"."categorias_de_animales"."desde"),
	CONSTRAINT "categorias_de_animales_categoria_valida" CHECK ("ganaderia"."categorias_de_animales"."categoria" in ('ternera', 'destete_hembra', 'novilla', 'vaca', 'ternero', 'destete_macho', 'torete', 'novillo', 'toro')),
	CONSTRAINT "categorias_de_animales_proposito_valido" CHECK ("ganaderia"."categorias_de_animales"."proposito" in ('cria', 'leche', 'doble_proposito', 'engorde', 'trabajo', 'reproductor', 'descarte')),
	CONSTRAINT "categorias_de_animales_motivo_valido" CHECK ("ganaderia"."categorias_de_animales"."motivo" in ('alta', 'destete', 'castracion', 'primer_parto', 'edad', 'descarte', 'manual'))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."categorias_de_animales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."propiedades_de_animales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"desde" date NOT NULL,
	"hasta" date,
	"propiedad" text NOT NULL,
	"propietario_id" uuid,
	"propietario" text,
	"porcentaje_propio" numeric(5, 2),
	"motivo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "propiedades_de_animales_vigencia" CHECK ("ganaderia"."propiedades_de_animales"."hasta" is null or "ganaderia"."propiedades_de_animales"."hasta" >= "ganaderia"."propiedades_de_animales"."desde"),
	CONSTRAINT "propiedades_de_animales_propiedad_valida" CHECK ("ganaderia"."propiedades_de_animales"."propiedad" in ('propio', 'de_tercero', 'en_sociedad')),
	CONSTRAINT "propiedades_de_animales_motivo_valido" CHECK ("ganaderia"."propiedades_de_animales"."motivo" in ('alta', 'compra_de_la_parte', 'venta_de_la_parte', 'correccion', 'otro')),
	CONSTRAINT "propiedades_de_animales_propietario" CHECK (("ganaderia"."propiedades_de_animales"."propiedad" = 'propio') = ("ganaderia"."propiedades_de_animales"."propietario" is null) and ("ganaderia"."propiedades_de_animales"."propiedad" = 'propio' or char_length("ganaderia"."propiedades_de_animales"."propietario") between 1 and 150)),
	CONSTRAINT "propiedades_de_animales_porcentaje" CHECK (("ganaderia"."propiedades_de_animales"."propiedad" = 'en_sociedad') = ("ganaderia"."propiedades_de_animales"."porcentaje_propio" is not null) and ("ganaderia"."propiedades_de_animales"."porcentaje_propio" is null or ("ganaderia"."propiedades_de_animales"."porcentaje_propio" > 0 and "ganaderia"."propiedades_de_animales"."porcentaje_propio" < 100)))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."propiedades_de_animales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."ubicaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"desde" date NOT NULL,
	"hasta" date,
	"localidad_id" uuid NOT NULL,
	"parcela_id" uuid,
	"traslado_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ubicaciones_vigencia" CHECK ("ganaderia"."ubicaciones"."hasta" is null or "ganaderia"."ubicaciones"."hasta" >= "ganaderia"."ubicaciones"."desde")
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."cambios_de_identificacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"campo" text NOT NULL,
	"anterior" text,
	"nuevo" text,
	"motivo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cambios_de_identificacion_campo_valido" CHECK ("ganaderia"."cambios_de_identificacion"."campo" in ('arete', 'diio')),
	CONSTRAINT "cambios_de_identificacion_motivo_valido" CHECK ("ganaderia"."cambios_de_identificacion"."motivo" in ('perdida', 'ilegible', 'correccion', 'oficial', 'otro')),
	CONSTRAINT "cambios_de_identificacion_algo_cambio" CHECK ("ganaderia"."cambios_de_identificacion"."anterior" is distinct from "ganaderia"."cambios_de_identificacion"."nuevo")
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."cambios_de_identificacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."fierros_de_animales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"fierro_id" uuid,
	"fierro_ajeno" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "fierros_de_animales_uno_solo" CHECK (("ganaderia"."fierros_de_animales"."fierro_id" is null) <> ("ganaderia"."fierros_de_animales"."fierro_ajeno" is null)),
	CONSTRAINT "fierros_de_animales_ajeno_largo" CHECK (("ganaderia"."fierros_de_animales"."fierro_ajeno" is null or (char_length("ganaderia"."fierros_de_animales"."fierro_ajeno") between 1 and 80 and "ganaderia"."fierros_de_animales"."fierro_ajeno" = btrim("ganaderia"."fierros_de_animales"."fierro_ajeno"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros_de_animales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_raza_fk" FOREIGN KEY ("raza_id","empresa_id") REFERENCES "ganaderia"."razas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_madre_fk" FOREIGN KEY ("madre_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_padre_fk" FOREIGN KEY ("padre_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."categorias_de_animales" ADD CONSTRAINT "categorias_de_animales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."categorias_de_animales" ADD CONSTRAINT "categorias_de_animales_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."propiedades_de_animales" ADD CONSTRAINT "propiedades_de_animales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."propiedades_de_animales" ADD CONSTRAINT "propiedades_de_animales_propietario_id_terceros_id_fk" FOREIGN KEY ("propietario_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."propiedades_de_animales" ADD CONSTRAINT "propiedades_de_animales_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."cambios_de_identificacion" ADD CONSTRAINT "cambios_de_identificacion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."cambios_de_identificacion" ADD CONSTRAINT "cambios_de_identificacion_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros_de_animales" ADD CONSTRAINT "fierros_de_animales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros_de_animales" ADD CONSTRAINT "fierros_de_animales_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."fierros_de_animales" ADD CONSTRAINT "fierros_de_animales_fierro_fk" FOREIGN KEY ("fierro_id","empresa_id") REFERENCES "ganaderia"."fierros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "animales_arete_en_hato" ON "ganaderia"."animales" USING btree ("empresa_id","arete") WHERE "ganaderia"."animales"."estado" = 'en_hato' and "ganaderia"."animales"."arete" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "animales_diio_en_hato" ON "ganaderia"."animales" USING btree ("empresa_id","diio") WHERE "ganaderia"."animales"."estado" = 'en_hato' and "ganaderia"."animales"."diio" is not null;--> statement-breakpoint
CREATE INDEX "animales_lista_idx" ON "ganaderia"."animales" USING btree ("empresa_id","localidad_id","estado","categoria");--> statement-breakpoint
CREATE INDEX "animales_parcela_idx" ON "ganaderia"."animales" USING btree ("empresa_id","parcela_id") WHERE "ganaderia"."animales"."estado" = 'en_hato';--> statement-breakpoint
CREATE INDEX "animales_madre_idx" ON "ganaderia"."animales" USING btree ("madre_id") WHERE "ganaderia"."animales"."madre_id" is not null;--> statement-breakpoint
CREATE INDEX "animales_padre_idx" ON "ganaderia"."animales" USING btree ("padre_id") WHERE "ganaderia"."animales"."padre_id" is not null;--> statement-breakpoint
CREATE INDEX "animales_raza_idx" ON "ganaderia"."animales" USING btree ("raza_id") WHERE "ganaderia"."animales"."raza_id" is not null;--> statement-breakpoint
CREATE INDEX "animales_propiedad_idx" ON "ganaderia"."animales" USING btree ("empresa_id","propiedad") WHERE "ganaderia"."animales"."estado" = 'en_hato' and "ganaderia"."animales"."propiedad" <> 'propio';--> statement-breakpoint
CREATE INDEX "categorias_de_animales_animal_idx" ON "ganaderia"."categorias_de_animales" USING btree ("animal_id","desde");--> statement-breakpoint
CREATE INDEX "propiedades_de_animales_animal_idx" ON "ganaderia"."propiedades_de_animales" USING btree ("animal_id","desde");--> statement-breakpoint
CREATE INDEX "propiedades_de_animales_propietario_idx" ON "ganaderia"."propiedades_de_animales" USING btree ("propietario_id") WHERE "ganaderia"."propiedades_de_animales"."propietario_id" is not null;--> statement-breakpoint
CREATE INDEX "ubicaciones_animal_idx" ON "ganaderia"."ubicaciones" USING btree ("animal_id","desde");--> statement-breakpoint
CREATE INDEX "cambios_de_identificacion_animal_idx" ON "ganaderia"."cambios_de_identificacion" USING btree ("animal_id","fecha");--> statement-breakpoint
CREATE INDEX "fierros_de_animales_animal_idx" ON "ganaderia"."fierros_de_animales" USING btree ("animal_id","fecha");--> statement-breakpoint
CREATE INDEX "fierros_de_animales_fierro_idx" ON "ganaderia"."fierros_de_animales" USING btree ("fierro_id") WHERE "ganaderia"."fierros_de_animales"."fierro_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."animales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."animales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."categorias_de_animales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."categorias_de_animales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = categorias_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = categorias_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."propiedades_de_animales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."propiedades_de_animales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = propiedades_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = propiedades_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."ubicaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."ubicaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = ubicaciones.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = ubicaciones.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."cambios_de_identificacion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."cambios_de_identificacion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = cambios_de_identificacion.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = cambios_de_identificacion.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."fierros_de_animales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."fierros_de_animales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = fierros_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = fierros_de_animales.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));