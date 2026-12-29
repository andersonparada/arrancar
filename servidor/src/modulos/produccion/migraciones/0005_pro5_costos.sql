CREATE TABLE "produccion"."actualizaciones_de_costo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"absorbido" numeric(14, 2) NOT NULL,
	"a_resultados" numeric(14, 2) NOT NULL,
	"documento_de_ajuste_id" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "actualizaciones_de_costo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "actualizaciones_de_costo_estado_valido" CHECK ("produccion"."actualizaciones_de_costo"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "actualizaciones_de_costo_monto_valido" CHECK ("produccion"."actualizaciones_de_costo"."monto" <> 0),
	CONSTRAINT "actualizaciones_de_costo_anulacion_completa" CHECK (("produccion"."actualizaciones_de_costo"."estado" = 'anulada') = ("produccion"."actualizaciones_de_costo"."anulado_en" is not null) and ("produccion"."actualizaciones_de_costo"."anulado_en" is not null) = ("produccion"."actualizaciones_de_costo"."anulado_por" is not null) and ("produccion"."actualizaciones_de_costo"."anulado_por" is not null) = ("produccion"."actualizaciones_de_costo"."motivo_de_anulacion" is not null)),
	CONSTRAINT "actualizaciones_de_costo_motivo_valido" CHECK (("produccion"."actualizaciones_de_costo"."motivo_de_anulacion" is null or (char_length("produccion"."actualizaciones_de_costo"."motivo_de_anulacion") between 1 and 300 and "produccion"."actualizaciones_de_costo"."motivo_de_anulacion" = btrim("produccion"."actualizaciones_de_costo"."motivo_de_anulacion"))))
);
--> statement-breakpoint
ALTER TABLE "produccion"."actualizaciones_de_costo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."diferencias_de_costo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"evento_id" uuid,
	"movimiento_id" uuid NOT NULL,
	"documento_de_costo_id" uuid,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"contrapartida" text NOT NULL,
	"actualizacion_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "diferencias_de_costo_evento_unico" UNIQUE NULLS NOT DISTINCT("evento_id","movimiento_id","documento_de_costo_id"),
	CONSTRAINT "diferencias_de_costo_monto_valido" CHECK ("produccion"."diferencias_de_costo"."monto" <> 0),
	CONSTRAINT "diferencias_de_costo_contrapartida_valida" CHECK ("produccion"."diferencias_de_costo"."contrapartida" in ('inventario', 'variacion'))
);
--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."actualizaciones_de_costo" ADD CONSTRAINT "actualizaciones_de_costo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."actualizaciones_de_costo" ADD CONSTRAINT "actualizaciones_de_costo_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."actualizaciones_de_costo" ADD CONSTRAINT "actualizaciones_de_costo_documento_fk" FOREIGN KEY ("documento_de_ajuste_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ADD CONSTRAINT "diferencias_de_costo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ADD CONSTRAINT "diferencias_de_costo_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ADD CONSTRAINT "diferencias_de_costo_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ADD CONSTRAINT "diferencias_de_costo_documento_fk" FOREIGN KEY ("documento_de_costo_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."diferencias_de_costo" ADD CONSTRAINT "diferencias_de_costo_actualizacion_fk" FOREIGN KEY ("actualizacion_id","empresa_id") REFERENCES "produccion"."actualizaciones_de_costo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "actualizaciones_de_costo_orden_idx" ON "produccion"."actualizaciones_de_costo" USING btree ("orden_id");--> statement-breakpoint
CREATE INDEX "diferencias_de_costo_orden_idx" ON "produccion"."diferencias_de_costo" USING btree ("orden_id");--> statement-breakpoint
CREATE INDEX "diferencias_de_costo_movimiento_idx" ON "produccion"."diferencias_de_costo" USING btree ("movimiento_id");--> statement-breakpoint
CREATE INDEX "diferencias_de_costo_documento_idx" ON "produccion"."diferencias_de_costo" USING btree ("documento_de_costo_id") WHERE "produccion"."diferencias_de_costo"."documento_de_costo_id" is not null;--> statement-breakpoint
CREATE INDEX "diferencias_de_costo_actualizacion_idx" ON "produccion"."diferencias_de_costo" USING btree ("actualizacion_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."actualizaciones_de_costo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "produccion"."actualizaciones_de_costo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.ordenes p where p.id = actualizaciones_de_costo.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.ordenes p where p.id = actualizaciones_de_costo.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."diferencias_de_costo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);