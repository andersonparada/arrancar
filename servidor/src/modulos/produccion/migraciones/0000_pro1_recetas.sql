CREATE SCHEMA "produccion";
--> statement-breakpoint
CREATE TABLE "produccion"."recetas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"se_hace" text NOT NULL,
	"copiada_de_id" uuid,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recetas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "recetas_nombre_largo" CHECK (char_length(btrim("produccion"."recetas"."nombre")) between 1 and 120),
	CONSTRAINT "recetas_se_hace" CHECK ("produccion"."recetas"."se_hace" in ('por_lote', 'al_vender'))
);
--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."articulos_de_renglon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"renglon_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"unidad_id" uuid NOT NULL,
	"merma_porcentaje" numeric(5, 2) DEFAULT '0' NOT NULL,
	"principal" boolean DEFAULT false NOT NULL,
	CONSTRAINT "articulos_de_renglon_unico" UNIQUE("renglon_id","articulo_id"),
	CONSTRAINT "articulos_de_renglon_cantidad" CHECK ("produccion"."articulos_de_renglon"."cantidad" > 0),
	CONSTRAINT "articulos_de_renglon_merma" CHECK ("produccion"."articulos_de_renglon"."merma_porcentaje" between 0 and 99.99)
);
--> statement-breakpoint
ALTER TABLE "produccion"."articulos_de_renglon" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."renglones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"version_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"nombre" text NOT NULL,
	"veces" smallint DEFAULT 1 NOT NULL,
	"se_elige_al_vender" boolean DEFAULT false NOT NULL,
	"se_puede_quitar" boolean DEFAULT false NOT NULL,
	CONSTRAINT "renglones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "renglones_orden_unico" UNIQUE("version_id","orden"),
	CONSTRAINT "renglones_nombre_largo" CHECK (char_length(btrim("produccion"."renglones"."nombre")) between 1 and 120),
	CONSTRAINT "renglones_veces" CHECK ("produccion"."renglones"."veces" between 1 and 20)
);
--> statement-breakpoint
ALTER TABLE "produccion"."renglones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."versiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"receta_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"vigente_desde" date,
	"rendimiento" numeric(14, 4) NOT NULL,
	"unidad_id" uuid NOT NULL,
	"mano_de_obra" numeric(14, 2) DEFAULT '0' NOT NULL,
	"gastos_indirectos" numeric(14, 2) DEFAULT '0' NOT NULL,
	"dias_de_vida" smallint,
	"preparacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "versiones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "versiones_numero_unico" UNIQUE("receta_id","numero"),
	CONSTRAINT "versiones_vigencia_unica" UNIQUE("receta_id","vigente_desde"),
	CONSTRAINT "versiones_estado" CHECK ("produccion"."versiones"."estado" in ('borrador', 'publicada')),
	CONSTRAINT "versiones_publicada_con_vigencia" CHECK ("produccion"."versiones"."estado" = 'borrador' or "produccion"."versiones"."vigente_desde" is not null),
	CONSTRAINT "versiones_rendimiento" CHECK ("produccion"."versiones"."rendimiento" > 0),
	CONSTRAINT "versiones_montos" CHECK ("produccion"."versiones"."mano_de_obra" >= 0 and "produccion"."versiones"."gastos_indirectos" >= 0),
	CONSTRAINT "versiones_dias_de_vida" CHECK ("produccion"."versiones"."dias_de_vida" > 0),
	CONSTRAINT "versiones_preparacion_largo" CHECK (char_length("produccion"."versiones"."preparacion") between 1 and 4000)
);
--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_copiada_de_fk" FOREIGN KEY ("copiada_de_id","empresa_id") REFERENCES "produccion"."recetas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."articulos_de_renglon" ADD CONSTRAINT "articulos_de_renglon_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."articulos_de_renglon" ADD CONSTRAINT "articulos_de_renglon_renglon_fk" FOREIGN KEY ("renglon_id","empresa_id") REFERENCES "produccion"."renglones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."articulos_de_renglon" ADD CONSTRAINT "articulos_de_renglon_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."articulos_de_renglon" ADD CONSTRAINT "articulos_de_renglon_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones" ADD CONSTRAINT "renglones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones" ADD CONSTRAINT "renglones_version_fk" FOREIGN KEY ("version_id","empresa_id") REFERENCES "produccion"."versiones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ADD CONSTRAINT "versiones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ADD CONSTRAINT "versiones_receta_fk" FOREIGN KEY ("receta_id","empresa_id") REFERENCES "produccion"."recetas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ADD CONSTRAINT "versiones_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recetas_articulo_activo_unico" ON "produccion"."recetas" USING btree ("empresa_id","articulo_id") WHERE "produccion"."recetas"."activa";--> statement-breakpoint
CREATE UNIQUE INDEX "recetas_nombre_activo_unico" ON "produccion"."recetas" USING btree ("empresa_id",core.nombre_normalizado("nombre")) WHERE "produccion"."recetas"."activa";--> statement-breakpoint
CREATE INDEX "recetas_articulo_idx" ON "produccion"."recetas" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "recetas_copiada_de_idx" ON "produccion"."recetas" USING btree ("copiada_de_id") WHERE "produccion"."recetas"."copiada_de_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "articulos_de_renglon_un_principal" ON "produccion"."articulos_de_renglon" USING btree ("renglon_id") WHERE "produccion"."articulos_de_renglon"."principal";--> statement-breakpoint
CREATE INDEX "articulos_de_renglon_articulo_idx" ON "produccion"."articulos_de_renglon" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "articulos_de_renglon_unidad_idx" ON "produccion"."articulos_de_renglon" USING btree ("unidad_id");--> statement-breakpoint
CREATE UNIQUE INDEX "versiones_un_borrador" ON "produccion"."versiones" USING btree ("receta_id") WHERE "produccion"."versiones"."estado" = 'borrador';--> statement-breakpoint
CREATE INDEX "versiones_unidad_idx" ON "produccion"."versiones" USING btree ("unidad_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."recetas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."articulos_de_renglon" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."renglones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."versiones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);