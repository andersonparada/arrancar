CREATE TABLE "ganaderia"."pesajes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"peso_kg" numeric(7, 2) NOT NULL,
	"metodo" text NOT NULL,
	"condicion_corporal" numeric(2, 1),
	"jornada_id" uuid,
	"es_al_destete" boolean DEFAULT false NOT NULL,
	"clave_de_captura" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pesajes_animal_fecha_unico" UNIQUE("animal_id","fecha"),
	CONSTRAINT "pesajes_peso_positivo" CHECK ("ganaderia"."pesajes"."peso_kg" > 0),
	CONSTRAINT "pesajes_metodo_valido" CHECK ("ganaderia"."pesajes"."metodo" in ('bascula', 'cinta', 'estimado')),
	CONSTRAINT "pesajes_condicion_corporal_rango" CHECK ("ganaderia"."pesajes"."condicion_corporal" is null or "ganaderia"."pesajes"."condicion_corporal" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."pesajes_de_lote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"cabezas_pesadas" integer NOT NULL,
	"peso_total_kg" numeric(10, 2) NOT NULL,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pesajes_de_lote_lote_fecha_unico" UNIQUE("lote_id","fecha"),
	CONSTRAINT "pesajes_de_lote_cabezas_positivas" CHECK ("ganaderia"."pesajes_de_lote"."cabezas_pesadas" > 0),
	CONSTRAINT "pesajes_de_lote_peso_positivo" CHECK ("ganaderia"."pesajes_de_lote"."peso_total_kg" > 0),
	CONSTRAINT "pesajes_de_lote_observaciones_largo" CHECK (("ganaderia"."pesajes_de_lote"."observaciones" is null or (char_length("ganaderia"."pesajes_de_lote"."observaciones") between 1 and 300 and "ganaderia"."pesajes_de_lote"."observaciones" = btrim("ganaderia"."pesajes_de_lote"."observaciones"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes_de_lote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes" ADD CONSTRAINT "pesajes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes" ADD CONSTRAINT "pesajes_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes" ADD CONSTRAINT "pesajes_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes_de_lote" ADD CONSTRAINT "pesajes_de_lote_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."pesajes_de_lote" ADD CONSTRAINT "pesajes_de_lote_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pesajes_clave_de_captura_unica" ON "ganaderia"."pesajes" USING btree ("empresa_id","clave_de_captura") WHERE "ganaderia"."pesajes"."clave_de_captura" is not null;--> statement-breakpoint
CREATE INDEX "pesajes_animal_idx" ON "ganaderia"."pesajes" USING btree ("animal_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "pesajes_jornada_idx" ON "ganaderia"."pesajes" USING btree ("jornada_id") WHERE "ganaderia"."pesajes"."jornada_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."pesajes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."pesajes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = pesajes.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = pesajes.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."pesajes_de_lote" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_lote_id" ON "ganaderia"."pesajes_de_lote" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.lotes p where p.id = pesajes_de_lote.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.lotes p where p.id = pesajes_de_lote.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));