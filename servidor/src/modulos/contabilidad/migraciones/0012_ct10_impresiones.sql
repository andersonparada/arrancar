CREATE TABLE "contabilidad"."folios" (
	"empresa_id" uuid NOT NULL,
	"libro" text NOT NULL,
	"ultimo_folio" integer DEFAULT 0 NOT NULL,
	"resolucion_de_habilitacion" text,
	"folio_habilitado_desde" integer,
	"folio_habilitado_hasta" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "folios_pkey" PRIMARY KEY("empresa_id","libro"),
	CONSTRAINT "folios_libro_valido" CHECK ("contabilidad"."folios"."libro" in ('diario', 'mayor', 'inventarios', 'estados_financieros')),
	CONSTRAINT "folios_ultimo_no_negativo" CHECK ("contabilidad"."folios"."ultimo_folio" >= 0),
	CONSTRAINT "folios_habilitacion_completa" CHECK (("contabilidad"."folios"."resolucion_de_habilitacion" is null) = ("contabilidad"."folios"."folio_habilitado_desde" is null) and ("contabilidad"."folios"."folio_habilitado_desde" is null) = ("contabilidad"."folios"."folio_habilitado_hasta" is null)),
	CONSTRAINT "folios_resolucion_larga" CHECK ("contabilidad"."folios"."resolucion_de_habilitacion" is null or char_length(btrim("contabilidad"."folios"."resolucion_de_habilitacion")) between 1 and 60),
	CONSTRAINT "folios_rango_valido" CHECK ("contabilidad"."folios"."folio_habilitado_desde" is null or ("contabilidad"."folios"."folio_habilitado_desde" >= 1 and "contabilidad"."folios"."folio_habilitado_desde" <= "contabilidad"."folios"."folio_habilitado_hasta")),
	CONSTRAINT "folios_ultimo_dentro_del_rango" CHECK ("contabilidad"."folios"."folio_habilitado_hasta" is null or "contabilidad"."folios"."ultimo_folio" <= "contabilidad"."folios"."folio_habilitado_hasta")
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."folios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contabilidad"."impresiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"libro" text NOT NULL,
	"ejercicio" smallint NOT NULL,
	"desde_mes" smallint NOT NULL,
	"hasta_mes" smallint NOT NULL,
	"modo" text NOT NULL,
	"folio_desde" integer NOT NULL,
	"folio_hasta" integer NOT NULL,
	"paginas" integer NOT NULL,
	"archivo_id" uuid NOT NULL,
	"version_de_plantilla" smallint NOT NULL,
	"resolucion_de_habilitacion" text,
	"firmantes" jsonb,
	"anexo_archivo_id" uuid,
	"anulada_en" timestamp with time zone,
	"anulada_por" uuid,
	"motivo" text,
	"constancia_archivo_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "impresiones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "impresiones_libro_valido" CHECK ("contabilidad"."impresiones"."libro" in ('diario', 'mayor', 'inventarios', 'estados_financieros')),
	CONSTRAINT "impresiones_modo_valido" CHECK ("contabilidad"."impresiones"."modo" in ('detallado', 'resumido')),
	CONSTRAINT "impresiones_resumido_solo_en_el_diario" CHECK ("contabilidad"."impresiones"."modo" = 'detallado' or "contabilidad"."impresiones"."libro" = 'diario'),
	CONSTRAINT "impresiones_meses_validos" CHECK ("contabilidad"."impresiones"."desde_mes" between 1 and 13 and "contabilidad"."impresiones"."hasta_mes" between 1 and 13 and "contabilidad"."impresiones"."desde_mes" <= "contabilidad"."impresiones"."hasta_mes"),
	CONSTRAINT "impresiones_folios_validos" CHECK ("contabilidad"."impresiones"."folio_desde" >= 1 and "contabilidad"."impresiones"."folio_hasta" >= "contabilidad"."impresiones"."folio_desde"),
	CONSTRAINT "impresiones_paginas_cuadran" CHECK ("contabilidad"."impresiones"."paginas" = "contabilidad"."impresiones"."folio_hasta" - "contabilidad"."impresiones"."folio_desde" + 1),
	CONSTRAINT "impresiones_anexo_si_resumido" CHECK (("contabilidad"."impresiones"."modo" = 'resumido') = ("contabilidad"."impresiones"."anexo_archivo_id" is not null)),
	CONSTRAINT "impresiones_constancia_si_anulada" CHECK (("contabilidad"."impresiones"."anulada_en" is null) = ("contabilidad"."impresiones"."constancia_archivo_id" is null) and ("contabilidad"."impresiones"."anulada_en" is null) = ("contabilidad"."impresiones"."motivo" is null)),
	CONSTRAINT "impresiones_motivo_largo" CHECK ("contabilidad"."impresiones"."motivo" is null or char_length(btrim("contabilidad"."impresiones"."motivo")) between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."impresiones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."folios" ADD CONSTRAINT "folios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."impresiones" ADD CONSTRAINT "impresiones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."impresiones" ADD CONSTRAINT "impresiones_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."impresiones" ADD CONSTRAINT "impresiones_anexo_fk" FOREIGN KEY ("anexo_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."impresiones" ADD CONSTRAINT "impresiones_constancia_fk" FOREIGN KEY ("constancia_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "impresiones_folio_unico" ON "contabilidad"."impresiones" USING btree ("empresa_id","libro","folio_desde") WHERE "contabilidad"."impresiones"."anulada_en" is null;--> statement-breakpoint
CREATE INDEX "impresiones_libro_idx" ON "contabilidad"."impresiones" USING btree ("empresa_id","libro","ejercicio");--> statement-breakpoint
ALTER TABLE "contabilidad"."periodos" ADD CONSTRAINT "periodos_impresion_fk" FOREIGN KEY ("impresion_id","empresa_id") REFERENCES "contabilidad"."impresiones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."folios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."impresiones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);