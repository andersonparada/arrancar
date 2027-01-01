CREATE TABLE "produccion"."correcciones_de_peso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"estado" text DEFAULT 'pedida' NOT NULL,
	"motivo" text NOT NULL,
	"comprobacion" text,
	"boleta_archivo_id" uuid,
	"boleta_era_obligatoria" boolean DEFAULT false NOT NULL,
	"clave_de_captura" uuid NOT NULL,
	"huella_de_captura" text NOT NULL,
	"lote_anotado_por" uuid NOT NULL,
	"fecha_de_aplicacion" date,
	"documento_de_inventario_id" uuid,
	"resuelta_por" uuid,
	"resuelta_en" timestamp with time zone,
	"motivo_de_resolucion" text,
	"aprobada_por_el_dueno" boolean DEFAULT false NOT NULL,
	"autoaprobada" boolean DEFAULT false NOT NULL,
	"avisos" jsonb,
	"confirmaciones" jsonb,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "correcciones_de_peso_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "correcciones_de_peso_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "correcciones_de_peso_clave_unica" UNIQUE("empresa_id","clave_de_captura"),
	CONSTRAINT "correcciones_de_peso_estado" CHECK ("produccion"."correcciones_de_peso"."estado" in ('pedida', 'aprobada', 'rechazada', 'anulada')),
	CONSTRAINT "correcciones_de_peso_motivo" CHECK (("produccion"."correcciones_de_peso"."motivo" is null or (char_length("produccion"."correcciones_de_peso"."motivo") between 1 and 300 and "produccion"."correcciones_de_peso"."motivo" = btrim("produccion"."correcciones_de_peso"."motivo")))),
	CONSTRAINT "correcciones_de_peso_comprobacion" CHECK (("produccion"."correcciones_de_peso"."comprobacion" is null or (char_length("produccion"."correcciones_de_peso"."comprobacion") between 1 and 300 and "produccion"."correcciones_de_peso"."comprobacion" = btrim("produccion"."correcciones_de_peso"."comprobacion")))),
	CONSTRAINT "correcciones_de_peso_resolucion" CHECK (("produccion"."correcciones_de_peso"."motivo_de_resolucion" is null or (char_length("produccion"."correcciones_de_peso"."motivo_de_resolucion") between 1 and 300 and "produccion"."correcciones_de_peso"."motivo_de_resolucion" = btrim("produccion"."correcciones_de_peso"."motivo_de_resolucion")))),
	CONSTRAINT "correcciones_de_peso_aprobada_completa" CHECK ("produccion"."correcciones_de_peso"."estado" <> 'aprobada' or ("produccion"."correcciones_de_peso"."fecha_de_aplicacion" is not null and "produccion"."correcciones_de_peso"."documento_de_inventario_id" is not null and "produccion"."correcciones_de_peso"."resuelta_por" is not null)),
	CONSTRAINT "correcciones_de_peso_rechazada_completa" CHECK ("produccion"."correcciones_de_peso"."estado" <> 'rechazada' or ("produccion"."correcciones_de_peso"."resuelta_por" is not null and "produccion"."correcciones_de_peso"."motivo_de_resolucion" is not null)),
	CONSTRAINT "correcciones_de_peso_marcas" CHECK ("produccion"."correcciones_de_peso"."documento_de_inventario_id" is null or coalesce(("produccion"."correcciones_de_peso"."resuelta_por" = "produccion"."correcciones_de_peso"."creado_por" or "produccion"."correcciones_de_peso"."resuelta_por" = "produccion"."correcciones_de_peso"."lote_anotado_por"), false) = ("produccion"."correcciones_de_peso"."aprobada_por_el_dueno" or "produccion"."correcciones_de_peso"."autoaprobada")),
	CONSTRAINT "correcciones_de_peso_una_marca" CHECK (not ("produccion"."correcciones_de_peso"."aprobada_por_el_dueno" and "produccion"."correcciones_de_peso"."autoaprobada")),
	CONSTRAINT "correcciones_de_peso_marca_con_motivo" CHECK (not ("produccion"."correcciones_de_peso"."aprobada_por_el_dueno" or "produccion"."correcciones_de_peso"."autoaprobada") or "produccion"."correcciones_de_peso"."motivo_de_resolucion" is not null),
	CONSTRAINT "correcciones_de_peso_anulacion" CHECK (("produccion"."correcciones_de_peso"."estado" = 'anulada') = ("produccion"."correcciones_de_peso"."anulado_en" is not null) and ("produccion"."correcciones_de_peso"."anulado_en" is not null) = ("produccion"."correcciones_de_peso"."anulado_por" is not null) and ("produccion"."correcciones_de_peso"."anulado_por" is not null) = ("produccion"."correcciones_de_peso"."motivo_de_anulacion" is not null) and ("produccion"."correcciones_de_peso"."anulado_por" is not null) = ("produccion"."correcciones_de_peso"."fecha_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "produccion"."correcciones_de_peso" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."productos_de_correccion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"correccion_id" uuid NOT NULL,
	"producto_de_orden_id" uuid NOT NULL,
	"cantidad_anterior" numeric(14, 4) NOT NULL,
	"cantidad_correcta" numeric(14, 4) NOT NULL,
	"diferencia_en_base" numeric(18, 4) DEFAULT '0' NOT NULL,
	"valor_de_reparto_anterior" numeric(14, 2),
	"valor_de_reparto_nuevo" numeric(14, 2),
	"costo_anterior" numeric(14, 2),
	"costo_nuevo" numeric(14, 2),
	"costo_de_la_cantidad" numeric(14, 2),
	"movimiento_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "productos_de_correccion_unico" UNIQUE("correccion_id","producto_de_orden_id"),
	CONSTRAINT "productos_de_correccion_cantidad" CHECK ("produccion"."productos_de_correccion"."cantidad_correcta" > 0)
);
--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_correccion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_id_empresa_unico" UNIQUE("id","empresa_id");--> statement-breakpoint
ALTER TABLE "produccion"."correcciones_de_peso" ADD CONSTRAINT "correcciones_de_peso_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."correcciones_de_peso" ADD CONSTRAINT "correcciones_de_peso_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."correcciones_de_peso" ADD CONSTRAINT "correcciones_de_peso_documento_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."correcciones_de_peso" ADD CONSTRAINT "correcciones_de_peso_boleta_fk" FOREIGN KEY ("boleta_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_correccion" ADD CONSTRAINT "productos_de_correccion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_correccion" ADD CONSTRAINT "productos_de_correccion_correccion_fk" FOREIGN KEY ("correccion_id","empresa_id") REFERENCES "produccion"."correcciones_de_peso"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_correccion" ADD CONSTRAINT "productos_de_correccion_producto_fk" FOREIGN KEY ("producto_de_orden_id","empresa_id") REFERENCES "produccion"."productos_de_orden"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "correcciones_de_peso_una_pedida" ON "produccion"."correcciones_de_peso" USING btree ("orden_id") WHERE "produccion"."correcciones_de_peso"."estado" = 'pedida';--> statement-breakpoint
CREATE UNIQUE INDEX "correcciones_de_peso_boleta_unica" ON "produccion"."correcciones_de_peso" USING btree ("boleta_archivo_id") WHERE "produccion"."correcciones_de_peso"."boleta_archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "correcciones_de_peso_orden_idx" ON "produccion"."correcciones_de_peso" USING btree ("orden_id","resuelta_en");--> statement-breakpoint
CREATE INDEX "correcciones_de_peso_estado_idx" ON "produccion"."correcciones_de_peso" USING btree ("empresa_id","estado","fecha_de_aplicacion");--> statement-breakpoint
CREATE INDEX "correcciones_de_peso_documento_idx" ON "produccion"."correcciones_de_peso" USING btree ("documento_de_inventario_id");--> statement-breakpoint
CREATE INDEX "productos_de_correccion_producto_idx" ON "produccion"."productos_de_correccion" USING btree ("producto_de_orden_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."correcciones_de_peso" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "produccion"."correcciones_de_peso" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.ordenes p where p.id = correcciones_de_peso.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.ordenes p where p.id = correcciones_de_peso.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."productos_de_correccion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_correccion_id" ON "produccion"."productos_de_correccion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.correcciones_de_peso p where p.id = productos_de_correccion.correccion_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.correcciones_de_peso p where p.id = productos_de_correccion.correccion_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));