CREATE TABLE "produccion"."preparaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"venta_id" uuid NOT NULL,
	"linea_de_venta_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	CONSTRAINT "preparaciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "preparaciones_cantidad_positiva" CHECK ("produccion"."preparaciones"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "produccion"."preparaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."renglones_de_preparacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"preparacion_id" uuid NOT NULL,
	"renglon_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"unidad_id" uuid NOT NULL,
	"quitado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "renglones_de_preparacion_cantidad_positiva" CHECK ("produccion"."renglones_de_preparacion"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."preparaciones" ADD CONSTRAINT "preparaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."preparaciones" ADD CONSTRAINT "preparaciones_version_fk" FOREIGN KEY ("version_id","empresa_id") REFERENCES "produccion"."versiones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ADD CONSTRAINT "renglones_de_preparacion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ADD CONSTRAINT "renglones_de_preparacion_fk" FOREIGN KEY ("preparacion_id","empresa_id") REFERENCES "produccion"."preparaciones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ADD CONSTRAINT "renglones_de_preparacion_renglon_fk" FOREIGN KEY ("renglon_id","empresa_id") REFERENCES "produccion"."renglones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ADD CONSTRAINT "renglones_de_preparacion_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."renglones_de_preparacion" ADD CONSTRAINT "renglones_de_preparacion_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "preparaciones_linea_vigente_unica" ON "produccion"."preparaciones" USING btree ("linea_de_venta_id") WHERE "produccion"."preparaciones"."vigente";--> statement-breakpoint
CREATE INDEX "preparaciones_venta_idx" ON "produccion"."preparaciones" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "preparaciones_version_idx" ON "produccion"."preparaciones" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "renglones_de_preparacion_preparacion_idx" ON "produccion"."renglones_de_preparacion" USING btree ("preparacion_id");--> statement-breakpoint
CREATE INDEX "renglones_de_preparacion_renglon_idx" ON "produccion"."renglones_de_preparacion" USING btree ("renglon_id");--> statement-breakpoint
CREATE INDEX "renglones_de_preparacion_articulo_idx" ON "produccion"."renglones_de_preparacion" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "renglones_de_preparacion_unidad_idx" ON "produccion"."renglones_de_preparacion" USING btree ("unidad_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."preparaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."renglones_de_preparacion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);