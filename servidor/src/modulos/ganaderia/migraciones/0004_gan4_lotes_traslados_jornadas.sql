CREATE TABLE "ganaderia"."jornadas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"localidad_id" uuid NOT NULL,
	"lote_id" uuid,
	"actividad" text NOT NULL,
	"responsable" text NOT NULL,
	"observaciones" text,
	"cerrada" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "jornadas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "jornadas_actividad_valida" CHECK ("ganaderia"."jornadas"."actividad" in ('pesaje', 'sanidad', 'palpacion', 'servicios', 'aretear', 'destete', 'conteo', 'mixta')),
	CONSTRAINT "jornadas_responsable_largo" CHECK (char_length("ganaderia"."jornadas"."responsable") between 1 and 120 and "ganaderia"."jornadas"."responsable" = btrim("ganaderia"."jornadas"."responsable")),
	CONSTRAINT "jornadas_observaciones_largo" CHECK (("ganaderia"."jornadas"."observaciones" is null or (char_length("ganaderia"."jornadas"."observaciones") between 1 and 500 and "ganaderia"."jornadas"."observaciones" = btrim("ganaderia"."jornadas"."observaciones"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."jornadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."lotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"especie" text NOT NULL,
	"finalidad" text NOT NULL,
	"fecha_de_inicio" date NOT NULL,
	"peso_meta_kg" numeric(7, 2),
	"gdp_meta_kg" numeric(5, 3),
	"fecha_objetivo" date,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"fecha_de_cierre" date,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lotes_de_ganado_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "lotes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "lotes_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "lotes_codigo_forma" CHECK ("ganaderia"."lotes"."codigo" ~ '^[A-Z0-9-]{1,20}$'),
	CONSTRAINT "lotes_nombre_largo" CHECK (char_length("ganaderia"."lotes"."nombre") between 1 and 120 and "ganaderia"."lotes"."nombre" = btrim("ganaderia"."lotes"."nombre")),
	CONSTRAINT "lotes_especie_valida" CHECK ("ganaderia"."lotes"."especie" in ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular')),
	CONSTRAINT "lotes_finalidad_valida" CHECK ("ganaderia"."lotes"."finalidad" in ('levante', 'engorde', 'cria', 'ordeno', 'reemplazo', 'descarte', 'otro')),
	CONSTRAINT "lotes_estado_valido" CHECK ("ganaderia"."lotes"."estado" in ('abierto', 'cerrado')),
	CONSTRAINT "lotes_peso_meta_positivo" CHECK ("ganaderia"."lotes"."peso_meta_kg" is null or "ganaderia"."lotes"."peso_meta_kg" > 0),
	CONSTRAINT "lotes_gdp_meta_rango" CHECK ("ganaderia"."lotes"."gdp_meta_kg" is null or ("ganaderia"."lotes"."gdp_meta_kg" > 0 and "ganaderia"."lotes"."gdp_meta_kg" < 5)),
	CONSTRAINT "lotes_objetivo_posterior" CHECK ("ganaderia"."lotes"."fecha_objetivo" is null or "ganaderia"."lotes"."fecha_objetivo" > "ganaderia"."lotes"."fecha_de_inicio"),
	CONSTRAINT "lotes_cierre_con_estado" CHECK (("ganaderia"."lotes"."estado" = 'cerrado') = ("ganaderia"."lotes"."fecha_de_cierre" is not null)),
	CONSTRAINT "lotes_cierre_posterior" CHECK ("ganaderia"."lotes"."fecha_de_cierre" is null or "ganaderia"."lotes"."fecha_de_cierre" >= "ganaderia"."lotes"."fecha_de_inicio"),
	CONSTRAINT "lotes_observaciones_largo" CHECK (("ganaderia"."lotes"."observaciones" is null or (char_length("ganaderia"."lotes"."observaciones") between 1 and 500 and "ganaderia"."lotes"."observaciones" = btrim("ganaderia"."lotes"."observaciones"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."animales_en_lotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"desde" date NOT NULL,
	"hasta" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "animales_en_lotes_vigencia" CHECK ("ganaderia"."animales_en_lotes"."hasta" is null or "ganaderia"."animales_en_lotes"."hasta" >= "ganaderia"."animales_en_lotes"."desde")
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_en_lotes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."traslados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"localidad_de_origen_id" uuid NOT NULL,
	"localidad_de_destino_id" uuid NOT NULL,
	"parcela_de_destino_id" uuid,
	"lote_id" uuid,
	"clase" text NOT NULL,
	"guia_de_movilizacion" text,
	"fecha_de_la_guia" date,
	"transportista" text,
	"placa" text,
	"cabezas" integer NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "traslados_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "traslados_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "traslados_clase_valida" CHECK ("ganaderia"."traslados"."clase" in ('interno', 'entre_fincas')),
	CONSTRAINT "traslados_estado_valido" CHECK ("ganaderia"."traslados"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "traslados_clase_segun_fincas" CHECK (("ganaderia"."traslados"."clase" = 'interno') = ("ganaderia"."traslados"."localidad_de_origen_id" = "ganaderia"."traslados"."localidad_de_destino_id")),
	CONSTRAINT "traslados_guia_solo_entre_fincas" CHECK ("ganaderia"."traslados"."guia_de_movilizacion" is null or "ganaderia"."traslados"."clase" = 'entre_fincas'),
	CONSTRAINT "traslados_fecha_de_la_guia_con_guia" CHECK ("ganaderia"."traslados"."fecha_de_la_guia" is null or "ganaderia"."traslados"."guia_de_movilizacion" is not null),
	CONSTRAINT "traslados_guia_largo" CHECK (("ganaderia"."traslados"."guia_de_movilizacion" is null or (char_length("ganaderia"."traslados"."guia_de_movilizacion") between 1 and 40 and "ganaderia"."traslados"."guia_de_movilizacion" = btrim("ganaderia"."traslados"."guia_de_movilizacion")))),
	CONSTRAINT "traslados_transportista_largo" CHECK (("ganaderia"."traslados"."transportista" is null or (char_length("ganaderia"."traslados"."transportista") between 1 and 120 and "ganaderia"."traslados"."transportista" = btrim("ganaderia"."traslados"."transportista")))),
	CONSTRAINT "traslados_placa_largo" CHECK (("ganaderia"."traslados"."placa" is null or (char_length("ganaderia"."traslados"."placa") between 1 and 15 and "ganaderia"."traslados"."placa" = btrim("ganaderia"."traslados"."placa")))),
	CONSTRAINT "traslados_observaciones_largo" CHECK (("ganaderia"."traslados"."observaciones" is null or (char_length("ganaderia"."traslados"."observaciones") between 1 and 300 and "ganaderia"."traslados"."observaciones" = btrim("ganaderia"."traslados"."observaciones")))),
	CONSTRAINT "traslados_cabezas_positivas" CHECK ("ganaderia"."traslados"."cabezas" > 0),
	CONSTRAINT "traslados_anulacion_completa" CHECK (("ganaderia"."traslados"."estado" = 'anulado') = ("ganaderia"."traslados"."anulado_en" is not null) and ("ganaderia"."traslados"."anulado_en" is not null) = ("ganaderia"."traslados"."anulado_por" is not null) and ("ganaderia"."traslados"."anulado_por" is not null) = ("ganaderia"."traslados"."motivo_de_anulacion" is not null)),
	CONSTRAINT "traslados_motivo_de_anulacion_rango" CHECK ("ganaderia"."traslados"."motivo_de_anulacion" is null or char_length("ganaderia"."traslados"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."jornadas" ADD CONSTRAINT "jornadas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."jornadas" ADD CONSTRAINT "jornadas_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."jornadas" ADD CONSTRAINT "jornadas_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_en_lotes" ADD CONSTRAINT "animales_en_lotes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_en_lotes" ADD CONSTRAINT "animales_en_lotes_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_en_lotes" ADD CONSTRAINT "animales_en_lotes_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ADD CONSTRAINT "traslados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ADD CONSTRAINT "traslados_origen_fk" FOREIGN KEY ("localidad_de_origen_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ADD CONSTRAINT "traslados_destino_fk" FOREIGN KEY ("localidad_de_destino_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ADD CONSTRAINT "traslados_parcela_fk" FOREIGN KEY ("parcela_de_destino_id","empresa_id","localidad_de_destino_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."traslados" ADD CONSTRAINT "traslados_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jornadas_fecha_idx" ON "ganaderia"."jornadas" USING btree ("empresa_id","localidad_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "lotes_lista_idx" ON "ganaderia"."lotes" USING btree ("empresa_id","localidad_id","estado");--> statement-breakpoint
CREATE INDEX "animales_en_lotes_animal_idx" ON "ganaderia"."animales_en_lotes" USING btree ("animal_id","desde");--> statement-breakpoint
CREATE INDEX "animales_en_lotes_lote_idx" ON "ganaderia"."animales_en_lotes" USING btree ("lote_id","desde");--> statement-breakpoint
CREATE INDEX "traslados_fecha_idx" ON "ganaderia"."traslados" USING btree ("empresa_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "traslados_origen_idx" ON "ganaderia"."traslados" USING btree ("localidad_de_origen_id");--> statement-breakpoint
CREATE INDEX "traslados_destino_idx" ON "ganaderia"."traslados" USING btree ("localidad_de_destino_id");--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_lote_fk" FOREIGN KEY ("lote_id","empresa_id","localidad_id") REFERENCES "ganaderia"."lotes"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_traslado_fk" FOREIGN KEY ("traslado_id","empresa_id") REFERENCES "ganaderia"."traslados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "animales_lote_idx" ON "ganaderia"."animales" USING btree ("empresa_id","lote_id") WHERE "ganaderia"."animales"."estado" = 'en_hato' and "ganaderia"."animales"."lote_id" is not null;--> statement-breakpoint
CREATE INDEX "ubicaciones_traslado_idx" ON "ganaderia"."ubicaciones" USING btree ("traslado_id") WHERE "ganaderia"."ubicaciones"."traslado_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."jornadas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."jornadas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."lotes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."lotes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."animales_en_lotes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."animales_en_lotes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = animales_en_lotes.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = animales_en_lotes.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."traslados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dos_localidades_ver" ON "ganaderia"."traslados" AS RESTRICTIVE FOR SELECT TO "arrancar_app" USING (('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_origen_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_destino_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )));--> statement-breakpoint
CREATE POLICY "dos_localidades_crear" ON "ganaderia"."traslados" AS RESTRICTIVE FOR INSERT TO "arrancar_app" WITH CHECK (('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_origen_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_destino_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )));--> statement-breakpoint
CREATE POLICY "dos_localidades_cambiar" ON "ganaderia"."traslados" AS RESTRICTIVE FOR UPDATE TO "arrancar_app" USING (('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_origen_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_destino_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ))) WITH CHECK (('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_origen_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_destino_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )));--> statement-breakpoint
CREATE POLICY "dos_localidades_eliminar" ON "ganaderia"."traslados" AS RESTRICTIVE FOR DELETE TO "arrancar_app" USING (('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_origen_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_de_destino_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )));