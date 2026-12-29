CREATE TABLE "produccion"."consumos_de_orden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"renglon_id" uuid,
	"articulo_id" uuid NOT NULL,
	"lote_id" uuid,
	"unidad_id" uuid NOT NULL,
	"cantidad_esperada" numeric(14, 4) NOT NULL,
	"cantidad_usada" numeric(14, 4) NOT NULL,
	"cantidad_perdida" numeric(14, 4) NOT NULL,
	"diferencia_confirmada" boolean DEFAULT false NOT NULL,
	"nota" text,
	"costo" numeric(14, 2) NOT NULL,
	"movimiento_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "consumos_articulo_y_lote_unico" UNIQUE NULLS NOT DISTINCT("orden_id","articulo_id","lote_id"),
	CONSTRAINT "consumos_cantidades_validas" CHECK ("produccion"."consumos_de_orden"."cantidad_esperada" >= 0 and "produccion"."consumos_de_orden"."cantidad_usada" >= 0 and "produccion"."consumos_de_orden"."cantidad_perdida" >= 0
        and "produccion"."consumos_de_orden"."cantidad_usada" + "produccion"."consumos_de_orden"."cantidad_perdida" > 0),
	CONSTRAINT "consumos_nota_valida" CHECK (("produccion"."consumos_de_orden"."nota" is null or (char_length("produccion"."consumos_de_orden"."nota") between 1 and 300 and "produccion"."consumos_de_orden"."nota" = btrim("produccion"."consumos_de_orden"."nota"))))
);
--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."perdidas_de_orden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"ajuste_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "perdidas_de_orden_ajuste_unico" UNIQUE("ajuste_id"),
	CONSTRAINT "perdidas_de_orden_unico" UNIQUE("orden_id","ajuste_id")
);
--> statement-breakpoint
ALTER TABLE "produccion"."perdidas_de_orden" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."ordenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"clave_de_captura" uuid NOT NULL,
	"huella_de_captura" text NOT NULL,
	"version_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"bodega_de_insumos_id" uuid NOT NULL,
	"bodega_de_producto_id" uuid NOT NULL,
	"cantidad_preparada" numeric(14, 4) NOT NULL,
	"cantidad_producida" numeric(14, 4),
	"cantidad_danada" numeric(14, 4) DEFAULT '0' NOT NULL,
	"mano_de_obra" numeric(14, 2) DEFAULT '0' NOT NULL,
	"gastos_indirectos" numeric(14, 2) DEFAULT '0' NOT NULL,
	"costo_de_insumos" numeric(14, 2),
	"costo_total" numeric(14, 2),
	"costo_esperado" numeric(14, 2),
	"lote_id" uuid,
	"vence_el" date,
	"documento_de_salida_id" uuid,
	"documento_de_entrada_id" uuid,
	"diferencia_confirmada" boolean DEFAULT false NOT NULL,
	"nota_de_diferencia" text,
	"estado" text DEFAULT 'terminada' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ordenes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ordenes_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "ordenes_clave_unica" UNIQUE("empresa_id","clave_de_captura"),
	CONSTRAINT "ordenes_salida_unica" UNIQUE("documento_de_salida_id"),
	CONSTRAINT "ordenes_entrada_unica" UNIQUE("documento_de_entrada_id"),
	CONSTRAINT "ordenes_estado_valido" CHECK ("produccion"."ordenes"."estado" in ('abierta', 'terminada', 'anulada')),
	CONSTRAINT "ordenes_numero_valido" CHECK ("produccion"."ordenes"."numero" > 0),
	CONSTRAINT "ordenes_cantidades_validas" CHECK ("produccion"."ordenes"."cantidad_preparada" > 0 and "produccion"."ordenes"."cantidad_producida" >= 0 and "produccion"."ordenes"."cantidad_danada" >= 0),
	CONSTRAINT "ordenes_gastos_validos" CHECK ("produccion"."ordenes"."mano_de_obra" >= 0 and "produccion"."ordenes"."gastos_indirectos" >= 0 and "produccion"."ordenes"."costo_total" >= 0),
	CONSTRAINT "ordenes_terminada_completa" CHECK ("produccion"."ordenes"."estado" = 'abierta' or (
  "produccion"."ordenes"."cantidad_producida" is not null and "produccion"."ordenes"."costo_de_insumos" is not null and "produccion"."ordenes"."costo_total" is not null
  and case when "produccion"."ordenes"."cantidad_producida" + "produccion"."ordenes"."cantidad_danada" > 0
    then "produccion"."ordenes"."documento_de_salida_id" is not null and "produccion"."ordenes"."documento_de_entrada_id" is not null
    else "produccion"."ordenes"."documento_de_salida_id" is null and "produccion"."ordenes"."documento_de_entrada_id" is null and "produccion"."ordenes"."lote_id" is null
      and "produccion"."ordenes"."mano_de_obra" = 0 and "produccion"."ordenes"."gastos_indirectos" = 0 and "produccion"."ordenes"."costo_total" = 0
  end
)),
	CONSTRAINT "ordenes_nota_valida" CHECK (("produccion"."ordenes"."nota_de_diferencia" is null or (char_length("produccion"."ordenes"."nota_de_diferencia") between 1 and 300 and "produccion"."ordenes"."nota_de_diferencia" = btrim("produccion"."ordenes"."nota_de_diferencia")))),
	CONSTRAINT "ordenes_anulacion_completa" CHECK (("produccion"."ordenes"."estado" = 'anulada') = ("produccion"."ordenes"."anulado_en" is not null) and ("produccion"."ordenes"."anulado_en" is not null) = ("produccion"."ordenes"."anulado_por" is not null) and ("produccion"."ordenes"."anulado_por" is not null) = ("produccion"."ordenes"."motivo_de_anulacion" is not null)),
	CONSTRAINT "ordenes_motivo_de_anulacion_rango" CHECK ("produccion"."ordenes"."motivo_de_anulacion" is null or char_length("produccion"."ordenes"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "ordenes_fecha_de_anulacion_de_su_estado" CHECK (("produccion"."ordenes"."estado" = 'anulada') = ("produccion"."ordenes"."fecha_de_anulacion" is not null)),
	CONSTRAINT "ordenes_fecha_de_anulacion_valida" CHECK ("produccion"."ordenes"."fecha_de_anulacion" is null or "produccion"."ordenes"."fecha_de_anulacion" >= "produccion"."ordenes"."fecha")
);
--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_de_orden_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_de_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_renglon_fk" FOREIGN KEY ("renglon_id","empresa_id") REFERENCES "produccion"."renglones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."consumos_de_orden" ADD CONSTRAINT "consumos_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."perdidas_de_orden" ADD CONSTRAINT "perdidas_de_orden_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."perdidas_de_orden" ADD CONSTRAINT "perdidas_de_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."perdidas_de_orden" ADD CONSTRAINT "perdidas_ajuste_fk" FOREIGN KEY ("ajuste_id","empresa_id") REFERENCES "inventarios"."ajustes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_version_fk" FOREIGN KEY ("version_id","empresa_id") REFERENCES "produccion"."versiones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_bodega_de_insumos_fk" FOREIGN KEY ("bodega_de_insumos_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_bodega_de_producto_fk" FOREIGN KEY ("bodega_de_producto_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_salida_fk" FOREIGN KEY ("documento_de_salida_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_entrada_fk" FOREIGN KEY ("documento_de_entrada_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ordenes_fecha_idx" ON "produccion"."ordenes" USING btree ("empresa_id","fecha","estado");--> statement-breakpoint
CREATE INDEX "ordenes_version_idx" ON "produccion"."ordenes" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "ordenes_bodega_de_insumos_idx" ON "produccion"."ordenes" USING btree ("bodega_de_insumos_id");--> statement-breakpoint
CREATE INDEX "ordenes_bodega_de_producto_idx" ON "produccion"."ordenes" USING btree ("bodega_de_producto_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."consumos_de_orden" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "produccion"."consumos_de_orden" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.ordenes p where p.id = consumos_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.ordenes p where p.id = consumos_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."perdidas_de_orden" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "produccion"."perdidas_de_orden" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.ordenes p where p.id = perdidas_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.ordenes p where p.id = perdidas_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."ordenes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_inventarios_bodegas" ON "produccion"."ordenes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_de_insumos_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_de_producto_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ))) WITH CHECK (('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_de_insumos_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) and ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_de_producto_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )));