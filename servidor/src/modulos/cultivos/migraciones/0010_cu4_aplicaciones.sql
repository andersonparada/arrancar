CREATE TABLE "cultivos"."aplicaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"labor_id" uuid,
	"parcela_id" uuid,
	"fecha" date NOT NULL,
	"bodega_id" uuid NOT NULL,
	"documento_de_inventario_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"costo_total" numeric(14, 2) NOT NULL,
	"aplicador" text,
	"responsable_tecnico" text,
	"area_tratada_m_2" numeric(14, 2),
	"carencia_hasta" date,
	"observaciones" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "aplicaciones_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "aplicaciones_documento_unico" UNIQUE("documento_de_inventario_id"),
	CONSTRAINT "aplicaciones_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "aplicaciones_id_empresa_localidad_bodega_unico" UNIQUE("id","empresa_id","localidad_id","bodega_id"),
	CONSTRAINT "aplicaciones_estado_valido" CHECK ("cultivos"."aplicaciones"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "aplicaciones_numero_valido" CHECK ("cultivos"."aplicaciones"."numero" > 0),
	CONSTRAINT "aplicaciones_costo_valido" CHECK ("cultivos"."aplicaciones"."costo_total" >= 0),
	CONSTRAINT "aplicaciones_area_valida" CHECK ("cultivos"."aplicaciones"."area_tratada_m_2" is null or "cultivos"."aplicaciones"."area_tratada_m_2" > 0),
	CONSTRAINT "aplicaciones_carencia_valida" CHECK ("cultivos"."aplicaciones"."carencia_hasta" is null or "cultivos"."aplicaciones"."carencia_hasta" >= "cultivos"."aplicaciones"."fecha"),
	CONSTRAINT "aplicaciones_aplicador_valido" CHECK (("cultivos"."aplicaciones"."aplicador" is null or (char_length("cultivos"."aplicaciones"."aplicador") between 1 and 120 and "cultivos"."aplicaciones"."aplicador" = btrim("cultivos"."aplicaciones"."aplicador")))),
	CONSTRAINT "aplicaciones_responsable_valido" CHECK (("cultivos"."aplicaciones"."responsable_tecnico" is null or (char_length("cultivos"."aplicaciones"."responsable_tecnico") between 1 and 120 and "cultivos"."aplicaciones"."responsable_tecnico" = btrim("cultivos"."aplicaciones"."responsable_tecnico")))),
	CONSTRAINT "aplicaciones_observaciones_validas" CHECK (("cultivos"."aplicaciones"."observaciones" is null or (char_length("cultivos"."aplicaciones"."observaciones") between 1 and 300 and "cultivos"."aplicaciones"."observaciones" = btrim("cultivos"."aplicaciones"."observaciones")))),
	CONSTRAINT "aplicaciones_anulacion_completa" CHECK (("cultivos"."aplicaciones"."estado" = 'anulada') = ("cultivos"."aplicaciones"."anulado_en" is not null) and ("cultivos"."aplicaciones"."anulado_en" is not null) = ("cultivos"."aplicaciones"."anulado_por" is not null) and ("cultivos"."aplicaciones"."anulado_por" is not null) = ("cultivos"."aplicaciones"."motivo_de_anulacion" is not null)),
	CONSTRAINT "aplicaciones_motivo_de_anulacion_rango" CHECK ("cultivos"."aplicaciones"."motivo_de_anulacion" is null or char_length("cultivos"."aplicaciones"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "aplicaciones_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."aplicaciones"."estado" = 'anulada') = ("cultivos"."aplicaciones"."fecha_de_anulacion" is not null)),
	CONSTRAINT "aplicaciones_fecha_de_anulacion_valida" CHECK ("cultivos"."aplicaciones"."fecha_de_anulacion" is null or "cultivos"."aplicaciones"."fecha_de_anulacion" >= "cultivos"."aplicaciones"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."recalculos_de_insumos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"aplicacion_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"evento_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"diferencia" numeric(14, 2) NOT NULL,
	"tratamiento" text NOT NULL,
	"articulo_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recalculos_de_insumos_evento_unico" UNIQUE("movimiento_id","evento_id"),
	CONSTRAINT "recalculos_de_insumos_tratamiento_valido" CHECK ("cultivos"."recalculos_de_insumos"."tratamiento" in ('al_ciclo', 'a_variacion')),
	CONSTRAINT "recalculos_de_insumos_diferencia_valida" CHECK ("cultivos"."recalculos_de_insumos"."diferencia" <> 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."renglones_de_aplicacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"aplicacion_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"bodega_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"lote_id" uuid,
	"cantidad" numeric(14, 4) NOT NULL,
	"cantidad_original" numeric(14, 4) NOT NULL,
	"unidad_original_id" uuid,
	"movimiento_id" uuid NOT NULL,
	"costo" numeric(14, 2) NOT NULL,
	"dosis_por_hectarea" numeric(14, 4),
	"dias_de_carencia" smallint,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_aplicacion_movimiento_unico" UNIQUE("movimiento_id"),
	CONSTRAINT "renglones_de_aplicacion_cantidad_valida" CHECK ("cultivos"."renglones_de_aplicacion"."cantidad" > 0 and "cultivos"."renglones_de_aplicacion"."cantidad_original" > 0),
	CONSTRAINT "renglones_de_aplicacion_costo_valido" CHECK ("cultivos"."renglones_de_aplicacion"."costo" >= 0),
	CONSTRAINT "renglones_de_aplicacion_dosis_valida" CHECK ("cultivos"."renglones_de_aplicacion"."dosis_por_hectarea" is null or "cultivos"."renglones_de_aplicacion"."dosis_por_hectarea" > 0),
	CONSTRAINT "renglones_de_aplicacion_carencia_valida" CHECK ("cultivos"."renglones_de_aplicacion"."dias_de_carencia" is null or "cultivos"."renglones_de_aplicacion"."dias_de_carencia" between 0 and 365)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_parcela_del_ciclo_fk" FOREIGN KEY ("ciclo_id","parcela_id","empresa_id") REFERENCES "cultivos"."parcelas_de_ciclos"("ciclo_id","parcela_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_labor_fk" FOREIGN KEY ("labor_id","empresa_id","localidad_id") REFERENCES "cultivos"."labores"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."aplicaciones" ADD CONSTRAINT "aplicaciones_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_aplicacion_fk" FOREIGN KEY ("aplicacion_id","empresa_id","localidad_id") REFERENCES "cultivos"."aplicaciones"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_aplicacion_fk" FOREIGN KEY ("aplicacion_id","empresa_id","localidad_id","bodega_id") REFERENCES "cultivos"."aplicaciones"("id","empresa_id","localidad_id","bodega_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_unidad_fk" FOREIGN KEY ("unidad_original_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_aplicacion" ADD CONSTRAINT "renglones_de_aplicacion_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aplicaciones_ciclo_fecha_idx" ON "cultivos"."aplicaciones" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "aplicaciones_empresa_fecha_idx" ON "cultivos"."aplicaciones" USING btree ("empresa_id","localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "aplicaciones_bodega_idx" ON "cultivos"."aplicaciones" USING btree ("bodega_id");--> statement-breakpoint
CREATE INDEX "recalculos_de_insumos_aplicacion_idx" ON "cultivos"."recalculos_de_insumos" USING btree ("aplicacion_id");--> statement-breakpoint
CREATE INDEX "renglones_de_aplicacion_aplicacion_idx" ON "cultivos"."renglones_de_aplicacion" USING btree ("aplicacion_id");--> statement-breakpoint
CREATE INDEX "renglones_de_aplicacion_articulo_idx" ON "cultivos"."renglones_de_aplicacion" USING btree ("articulo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."aplicaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."aplicaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_inventarios_bodegas" ON "cultivos"."aplicaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."recalculos_de_insumos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."recalculos_de_insumos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."renglones_de_aplicacion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."renglones_de_aplicacion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_inventarios_bodegas" ON "cultivos"."renglones_de_aplicacion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));