CREATE TABLE "ganaderia"."controles_lecheros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"hembra_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"litros" numeric(6, 2) NOT NULL,
	"destino" text DEFAULT 'venta' NOT NULL,
	"retiro_forzado" boolean DEFAULT false NOT NULL,
	"jornada_id" uuid,
	"clave_de_captura" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "controles_lecheros_hembra_fecha_unico" UNIQUE("hembra_id","fecha"),
	CONSTRAINT "controles_lecheros_litros_positivos" CHECK ("ganaderia"."controles_lecheros"."litros" > 0),
	CONSTRAINT "controles_lecheros_destino_valido" CHECK ("ganaderia"."controles_lecheros"."destino" in ('venta', 'terneros', 'descarte'))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."controles_lecheros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."entregas_de_leche" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ordeno_id" uuid NOT NULL,
	"comprador_id" uuid,
	"comprador" text NOT NULL,
	"litros" numeric(10, 2) NOT NULL,
	"referencia" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "entregas_de_leche_litros_positivos" CHECK ("ganaderia"."entregas_de_leche"."litros" > 0),
	CONSTRAINT "entregas_de_leche_comprador_largo" CHECK (char_length("ganaderia"."entregas_de_leche"."comprador") between 1 and 150 and "ganaderia"."entregas_de_leche"."comprador" = btrim("ganaderia"."entregas_de_leche"."comprador")),
	CONSTRAINT "entregas_de_leche_referencia_largo" CHECK (("ganaderia"."entregas_de_leche"."referencia" is null or (char_length("ganaderia"."entregas_de_leche"."referencia") between 1 and 60 and "ganaderia"."entregas_de_leche"."referencia" = btrim("ganaderia"."entregas_de_leche"."referencia"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."entregas_de_leche" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."ordenos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"especie" text DEFAULT 'bovino' NOT NULL,
	"turno" text NOT NULL,
	"hembras_ordenadas" smallint,
	"litros_totales" numeric(10, 2) NOT NULL,
	"litros_entregados" numeric(10, 2) DEFAULT '0' NOT NULL,
	"litros_a_terneros" numeric(10, 2) DEFAULT '0' NOT NULL,
	"litros_consumo_interno" numeric(10, 2) DEFAULT '0' NOT NULL,
	"litros_descartados" numeric(10, 2) DEFAULT '0' NOT NULL,
	"litros_merma" numeric(10, 2) DEFAULT '0' NOT NULL,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ordenos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ordenos_finca_fecha_turno_especie_unico" UNIQUE("empresa_id","localidad_id","fecha","turno","especie"),
	CONSTRAINT "ordenos_turno_valido" CHECK ("ganaderia"."ordenos"."turno" in ('manana', 'tarde', 'unico')),
	CONSTRAINT "ordenos_especie_que_se_ordena" CHECK ("ganaderia"."ordenos"."especie" in ('bovino', 'bubalino', 'ovino', 'caprino')),
	CONSTRAINT "ordenos_hembras_no_negativas" CHECK ("ganaderia"."ordenos"."hembras_ordenadas" is null or "ganaderia"."ordenos"."hembras_ordenadas" >= 0),
	CONSTRAINT "ordenos_litros_totales_positivos" CHECK ("ganaderia"."ordenos"."litros_totales" > 0),
	CONSTRAINT "ordenos_destinos_no_negativos" CHECK ("ganaderia"."ordenos"."litros_entregados" >= 0 and "ganaderia"."ordenos"."litros_a_terneros" >= 0 and "ganaderia"."ordenos"."litros_consumo_interno" >= 0 and "ganaderia"."ordenos"."litros_descartados" >= 0 and "ganaderia"."ordenos"."litros_merma" >= 0),
	CONSTRAINT "ordenos_destinos_suman_el_total" CHECK ("ganaderia"."ordenos"."litros_entregados" + "ganaderia"."ordenos"."litros_a_terneros" + "ganaderia"."ordenos"."litros_consumo_interno" + "ganaderia"."ordenos"."litros_descartados" + "ganaderia"."ordenos"."litros_merma" = "ganaderia"."ordenos"."litros_totales"),
	CONSTRAINT "ordenos_observaciones_largo" CHECK (("ganaderia"."ordenos"."observaciones" is null or (char_length("ganaderia"."ordenos"."observaciones") between 1 and 300 and "ganaderia"."ordenos"."observaciones" = btrim("ganaderia"."ordenos"."observaciones"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."ordenos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."controles_lecheros" ADD CONSTRAINT "controles_lecheros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."controles_lecheros" ADD CONSTRAINT "controles_lecheros_hembra_id_fk" FOREIGN KEY ("hembra_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."controles_lecheros" ADD CONSTRAINT "controles_lecheros_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."entregas_de_leche" ADD CONSTRAINT "entregas_de_leche_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."entregas_de_leche" ADD CONSTRAINT "entregas_de_leche_comprador_id_terceros_id_fk" FOREIGN KEY ("comprador_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."entregas_de_leche" ADD CONSTRAINT "entregas_de_leche_ordeno_fk" FOREIGN KEY ("ordeno_id","empresa_id") REFERENCES "ganaderia"."ordenos"("id","empresa_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ordenos" ADD CONSTRAINT "ordenos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ordenos" ADD CONSTRAINT "ordenos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "controles_lecheros_clave_de_captura_unica" ON "ganaderia"."controles_lecheros" USING btree ("empresa_id","clave_de_captura") WHERE "ganaderia"."controles_lecheros"."clave_de_captura" is not null;--> statement-breakpoint
CREATE INDEX "controles_lecheros_fecha_idx" ON "ganaderia"."controles_lecheros" USING btree ("empresa_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "controles_lecheros_jornada_idx" ON "ganaderia"."controles_lecheros" USING btree ("jornada_id") WHERE "ganaderia"."controles_lecheros"."jornada_id" is not null;--> statement-breakpoint
CREATE INDEX "entregas_de_leche_ordeno_idx" ON "ganaderia"."entregas_de_leche" USING btree ("ordeno_id");--> statement-breakpoint
CREATE INDEX "entregas_de_leche_comprador_idx" ON "ganaderia"."entregas_de_leche" USING btree ("comprador_id") WHERE "ganaderia"."entregas_de_leche"."comprador_id" is not null;--> statement-breakpoint
CREATE INDEX "ordenos_lista_idx" ON "ganaderia"."ordenos" USING btree ("empresa_id","localidad_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."controles_lecheros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_hembra_id" ON "ganaderia"."controles_lecheros" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = controles_lecheros.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = controles_lecheros.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."entregas_de_leche" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_ordeno_id" ON "ganaderia"."entregas_de_leche" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.ordenos p where p.id = entregas_de_leche.ordeno_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.ordenos p where p.id = entregas_de_leche.ordeno_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."ordenos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."ordenos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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