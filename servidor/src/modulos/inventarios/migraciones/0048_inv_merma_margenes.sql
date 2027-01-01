CREATE TABLE "inventarios"."articulos_del_margen" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"margen_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"bodega_id" uuid,
	"porcentaje" numeric(6, 3) NOT NULL,
	"conversion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "articulos_del_margen_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "articulos_del_margen_unico" UNIQUE NULLS NOT DISTINCT("margen_id","articulo_id","bodega_id"),
	CONSTRAINT "articulos_del_margen_porcentaje" CHECK ("inventarios"."articulos_del_margen"."porcentaje" > 0 and "inventarios"."articulos_del_margen"."porcentaje" <= 100),
	CONSTRAINT "articulos_del_margen_conversion_largo" CHECK ("inventarios"."articulos_del_margen"."conversion" is null or char_length(btrim("inventarios"."articulos_del_margen"."conversion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."articulos_del_margen" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."margenes_de_merma" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"respaldo" text NOT NULL,
	"emisor" text,
	"tipo_de_emisor" text,
	"profesion" text,
	"colegiado" text,
	"es_independiente" boolean DEFAULT false NOT NULL,
	"fecha_del_dictamen" date,
	"archivo_id" uuid,
	"vale_desde" date NOT NULL,
	"vale_hasta" date NOT NULL,
	"fin_puesto_por_la_empresa" boolean DEFAULT false NOT NULL,
	"condiciones" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "margenes_de_merma_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "margenes_de_merma_respaldo" CHECK ("inventarios"."margenes_de_merma"."respaldo" in ('dictamen', 'control')),
	CONSTRAINT "margenes_de_merma_tipo_de_emisor" CHECK ("inventarios"."margenes_de_merma"."tipo_de_emisor" in ('profesional_independiente', 'institucion')),
	CONSTRAINT "margenes_de_merma_dictamen_completo" CHECK ("inventarios"."margenes_de_merma"."respaldo" <> 'dictamen' or ("inventarios"."margenes_de_merma"."emisor" is not null and "inventarios"."margenes_de_merma"."tipo_de_emisor" is not null
      and "inventarios"."margenes_de_merma"."fecha_del_dictamen" is not null and "inventarios"."margenes_de_merma"."archivo_id" is not null
      and ("inventarios"."margenes_de_merma"."tipo_de_emisor" <> 'profesional_independiente' or "inventarios"."margenes_de_merma"."es_independiente"))),
	CONSTRAINT "margenes_de_merma_vigencia" CHECK ("inventarios"."margenes_de_merma"."vale_hasta" >= "inventarios"."margenes_de_merma"."vale_desde"),
	CONSTRAINT "margenes_de_merma_anulacion_completa" CHECK (num_nulls("inventarios"."margenes_de_merma"."anulado_en", "inventarios"."margenes_de_merma"."anulado_por", "inventarios"."margenes_de_merma"."motivo_de_anulacion") in (0, 3)),
	CONSTRAINT "margenes_de_merma_emisor_largo" CHECK ("inventarios"."margenes_de_merma"."emisor" is null or char_length(btrim("inventarios"."margenes_de_merma"."emisor")) between 1 and 150),
	CONSTRAINT "margenes_de_merma_condiciones_largo" CHECK ("inventarios"."margenes_de_merma"."condiciones" is null or char_length(btrim("inventarios"."margenes_de_merma"."condiciones")) between 1 and 500),
	CONSTRAINT "margenes_de_merma_motivo_largo" CHECK ("inventarios"."margenes_de_merma"."motivo_de_anulacion" is null or char_length(btrim("inventarios"."margenes_de_merma"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."margenes_de_merma" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."articulos_del_margen" ADD CONSTRAINT "articulos_del_margen_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."articulos_del_margen" ADD CONSTRAINT "articulos_del_margen_margen_fk" FOREIGN KEY ("margen_id","empresa_id") REFERENCES "inventarios"."margenes_de_merma"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."articulos_del_margen" ADD CONSTRAINT "articulos_del_margen_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."articulos_del_margen" ADD CONSTRAINT "articulos_del_margen_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."margenes_de_merma" ADD CONSTRAINT "margenes_de_merma_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."margenes_de_merma" ADD CONSTRAINT "margenes_de_merma_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "articulos_del_margen_articulo_idx" ON "inventarios"."articulos_del_margen" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "articulos_del_margen_bodega_idx" ON "inventarios"."articulos_del_margen" USING btree ("bodega_id") WHERE "inventarios"."articulos_del_margen"."bodega_id" is not null;--> statement-breakpoint
CREATE INDEX "margenes_de_merma_vigencia_idx" ON "inventarios"."margenes_de_merma" USING btree ("empresa_id","vale_desde","vale_hasta") WHERE "inventarios"."margenes_de_merma"."anulado_en" is null;--> statement-breakpoint
CREATE INDEX "margenes_de_merma_archivo_idx" ON "inventarios"."margenes_de_merma" USING btree ("archivo_id") WHERE "inventarios"."margenes_de_merma"."archivo_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."articulos_del_margen" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."margenes_de_merma" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);