CREATE TABLE "inventarios"."conteos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"bodega_id" uuid NOT NULL,
	"categoria_id" uuid,
	"congelado_en" timestamp with time zone NOT NULL,
	"fecha" date NOT NULL,
	"bloquea_la_bodega" boolean NOT NULL,
	"estado" text DEFAULT 'en_curso' NOT NULL,
	"cerrado_en" timestamp with time zone,
	"cerrado_por" uuid,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"participantes" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conteos_numero_unico" UNIQUE("empresa_id","numero"),
	CONSTRAINT "conteos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conteos_numero_positivo" CHECK ("inventarios"."conteos"."numero" > 0),
	CONSTRAINT "conteos_estado" CHECK ("inventarios"."conteos"."estado" in ('en_curso', 'cerrado', 'anulado')),
	CONSTRAINT "conteos_cierre_completo" CHECK (("inventarios"."conteos"."estado" = 'cerrado') = ("inventarios"."conteos"."cerrado_en" is not null and "inventarios"."conteos"."cerrado_por" is not null)),
	CONSTRAINT "conteos_anulacion_completa" CHECK (("inventarios"."conteos"."estado" = 'anulado') = ("inventarios"."conteos"."anulado_en" is not null and "inventarios"."conteos"."anulado_por" is not null and "inventarios"."conteos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "conteos_motivo_de_anulacion_largo" CHECK ("inventarios"."conteos"."motivo_de_anulacion" is null or char_length(btrim("inventarios"."conteos"."motivo_de_anulacion")) between 1 and 300),
	CONSTRAINT "conteos_participantes_largo" CHECK ("inventarios"."conteos"."participantes" is null or char_length(btrim("inventarios"."conteos"."participantes")) between 1 and 500),
	CONSTRAINT "conteos_observaciones_largo" CHECK ("inventarios"."conteos"."observaciones" is null or char_length(btrim("inventarios"."conteos"."observaciones")) between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."conteos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."lineas_de_conteo" (
	"empresa_id" uuid NOT NULL,
	"conteo_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"lote_id" uuid,
	"lote_clave" uuid DEFAULT '00000000-0000-0000-0000-000000000000' NOT NULL,
	"existencia_teorica" numeric(16, 4) NOT NULL,
	"existencia_al_cerrar" numeric(16, 4),
	"contado" numeric(16, 4),
	"contado_en" timestamp with time zone,
	"contado_por" uuid,
	"leido_por_codigo" boolean DEFAULT false NOT NULL,
	"observacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_conteo_pk" PRIMARY KEY("empresa_id","conteo_id","articulo_id","lote_clave"),
	CONSTRAINT "lineas_de_conteo_clave_del_lote" CHECK ("inventarios"."lineas_de_conteo"."lote_clave" = coalesce("inventarios"."lineas_de_conteo"."lote_id", '00000000-0000-0000-0000-000000000000'::uuid)),
	CONSTRAINT "lineas_de_conteo_teorica" CHECK ("inventarios"."lineas_de_conteo"."existencia_teorica" >= 0),
	CONSTRAINT "lineas_de_conteo_al_cerrar" CHECK ("inventarios"."lineas_de_conteo"."existencia_al_cerrar" is null or "inventarios"."lineas_de_conteo"."existencia_al_cerrar" >= 0),
	CONSTRAINT "lineas_de_conteo_contado" CHECK ("inventarios"."lineas_de_conteo"."contado" is null or "inventarios"."lineas_de_conteo"."contado" >= 0),
	CONSTRAINT "lineas_de_conteo_contado_completo" CHECK (("inventarios"."lineas_de_conteo"."contado" is not null) = ("inventarios"."lineas_de_conteo"."contado_en" is not null and "inventarios"."lineas_de_conteo"."contado_por" is not null)),
	CONSTRAINT "lineas_de_conteo_observacion_largo" CHECK ("inventarios"."lineas_de_conteo"."observacion" is null or char_length(btrim("inventarios"."lineas_de_conteo"."observacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_conteo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD COLUMN "origen" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD COLUMN "conteo_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."conteos" ADD CONSTRAINT "conteos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."conteos" ADD CONSTRAINT "conteos_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."conteos" ADD CONSTRAINT "conteos_categoria_fk" FOREIGN KEY ("categoria_id","empresa_id") REFERENCES "inventarios"."categorias"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id") REFERENCES "inventarios"."conteos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_conteo" ADD CONSTRAINT "lineas_de_conteo_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conteos_uno_en_curso_por_bodega" ON "inventarios"."conteos" USING btree ("bodega_id") WHERE "inventarios"."conteos"."estado" = 'en_curso';--> statement-breakpoint
CREATE INDEX "conteos_bodega_fecha_idx" ON "inventarios"."conteos" USING btree ("bodega_id","fecha");--> statement-breakpoint
CREATE INDEX "conteos_estado_idx" ON "inventarios"."conteos" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "lineas_de_conteo_pendientes_idx" ON "inventarios"."lineas_de_conteo" USING btree ("conteo_id") WHERE "inventarios"."lineas_de_conteo"."contado" is null;--> statement-breakpoint
CREATE INDEX "lineas_de_conteo_articulo_idx" ON "inventarios"."lineas_de_conteo" USING btree ("articulo_id");--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id") REFERENCES "inventarios"."conteos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ajustes_un_ajuste_por_conteo" ON "inventarios"."ajustes" USING btree ("conteo_id") WHERE "inventarios"."ajustes"."conteo_id" is not null;--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_origen" CHECK ("inventarios"."ajustes"."origen" in ('manual', 'conteo'));--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_conteo_segun_origen" CHECK (("inventarios"."ajustes"."origen" = 'conteo') = ("inventarios"."ajustes"."conteo_id" is not null));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."conteos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_inventarios_bodegas" ON "inventarios"."conteos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."lineas_de_conteo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);