CREATE TABLE "ganaderia"."suministros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"articulo_id" uuid NOT NULL,
	"bodega_id" uuid NOT NULL,
	"cantidad" numeric(14, 3) NOT NULL,
	"kilos" numeric(12, 2),
	"observaciones" text,
	"documento_de_inventario_id" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "suministros_cantidad_positiva" CHECK ("ganaderia"."suministros"."cantidad" > 0),
	CONSTRAINT "suministros_kilos_positivos" CHECK ("ganaderia"."suministros"."kilos" is null or "ganaderia"."suministros"."kilos" > 0),
	CONSTRAINT "suministros_observaciones_largo" CHECK (("ganaderia"."suministros"."observaciones" is null or (char_length("ganaderia"."suministros"."observaciones") between 1 and 300 and "ganaderia"."suministros"."observaciones" = btrim("ganaderia"."suministros"."observaciones")))),
	CONSTRAINT "suministros_estado_valido" CHECK ("ganaderia"."suministros"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "suministros_anulacion_completa" CHECK (("ganaderia"."suministros"."estado" = 'anulado') = ("ganaderia"."suministros"."anulado_en" is not null) and ("ganaderia"."suministros"."anulado_en" is not null) = ("ganaderia"."suministros"."anulado_por" is not null) and ("ganaderia"."suministros"."anulado_por" is not null) = ("ganaderia"."suministros"."motivo_de_anulacion" is not null)),
	CONSTRAINT "suministros_motivo_de_anulacion_rango" CHECK ("ganaderia"."suministros"."motivo_de_anulacion" is null or char_length("ganaderia"."suministros"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."suministros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."suministros" ADD CONSTRAINT "suministros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."suministros" ADD CONSTRAINT "suministros_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."suministros" ADD CONSTRAINT "suministros_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "suministros_lote_idx" ON "ganaderia"."suministros" USING btree ("lote_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "suministros_articulo_idx" ON "ganaderia"."suministros" USING btree ("articulo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."suministros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_lote_id" ON "ganaderia"."suministros" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.lotes p where p.id = suministros.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.lotes p where p.id = suministros.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));