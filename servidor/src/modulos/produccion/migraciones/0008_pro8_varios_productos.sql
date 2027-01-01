CREATE TABLE "produccion"."productos_de_orden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"orden" smallint NOT NULL,
	"articulo_id" uuid NOT NULL,
	"unidad_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"cantidad_buena" numeric(14, 4) NOT NULL,
	"cantidad_danada" numeric(14, 4) DEFAULT '0' NOT NULL,
	"precio_usado" numeric(14, 6),
	"origen_del_precio" text,
	"valor_de_reparto" numeric(14, 2),
	"costo" numeric(14, 2) NOT NULL,
	"lote_id" uuid,
	"vence_el" date,
	"movimiento_id" uuid NOT NULL,
	CONSTRAINT "productos_de_orden_orden_unico" UNIQUE("orden_id","orden"),
	CONSTRAINT "productos_de_orden_articulo_unico" UNIQUE("orden_id","articulo_id"),
	CONSTRAINT "productos_de_orden_clase" CHECK ("produccion"."productos_de_orden"."clase" in ('principal', 'subproducto')),
	CONSTRAINT "productos_de_orden_cantidades" CHECK ("produccion"."productos_de_orden"."cantidad_buena" >= 0 and "produccion"."productos_de_orden"."cantidad_danada" >= 0 and "produccion"."productos_de_orden"."cantidad_buena" + "produccion"."productos_de_orden"."cantidad_danada" > 0),
	CONSTRAINT "productos_de_orden_montos" CHECK ("produccion"."productos_de_orden"."costo" >= 0 and "produccion"."productos_de_orden"."precio_usado" >= 0 and "produccion"."productos_de_orden"."valor_de_reparto" >= 0),
	CONSTRAINT "productos_de_orden_origen_del_precio" CHECK ("produccion"."productos_de_orden"."origen_del_precio" in ('ventas', 'receta'))
);
--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "produccion"."productos_de_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"orden" smallint NOT NULL,
	"articulo_id" uuid NOT NULL,
	"unidad_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"empresa_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"precio_de_referencia" numeric(14, 4),
	"sin_iva" boolean DEFAULT false NOT NULL,
	"usar_siempre_precio" boolean DEFAULT false NOT NULL,
	"dias_de_vida" smallint,
	CONSTRAINT "productos_de_version_orden_unico" UNIQUE("version_id","orden"),
	CONSTRAINT "productos_de_version_articulo_unico" UNIQUE("version_id","articulo_id"),
	CONSTRAINT "productos_de_version_clase" CHECK ("produccion"."productos_de_version"."clase" in ('principal', 'subproducto')),
	CONSTRAINT "productos_de_version_precio" CHECK ("produccion"."productos_de_version"."precio_de_referencia" > 0),
	CONSTRAINT "productos_de_version_dias_de_vida" CHECK ("produccion"."productos_de_version"."dias_de_vida" > 0)
);
--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" DROP CONSTRAINT "ordenes_terminada_completa";--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ALTER COLUMN "articulo_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD COLUMN "rinde" text DEFAULT 'un_producto' NOT NULL;--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD COLUMN "rinde" text DEFAULT 'un_producto' NOT NULL;--> statement-breakpoint
ALTER TABLE "produccion"."renglones" ADD COLUMN "es_base" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ADD COLUMN "rendimiento_normal" numeric(14, 4);--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "produccion"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_orden" ADD CONSTRAINT "productos_de_orden_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_version" ADD CONSTRAINT "productos_de_version_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_version" ADD CONSTRAINT "productos_de_version_version_fk" FOREIGN KEY ("version_id","empresa_id") REFERENCES "produccion"."versiones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_version" ADD CONSTRAINT "productos_de_version_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produccion"."productos_de_version" ADD CONSTRAINT "productos_de_version_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "productos_de_orden_articulo_idx" ON "produccion"."productos_de_orden" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "productos_de_orden_unidad_idx" ON "produccion"."productos_de_orden" USING btree ("unidad_id");--> statement-breakpoint
CREATE INDEX "productos_de_orden_movimiento_idx" ON "produccion"."productos_de_orden" USING btree ("movimiento_id");--> statement-breakpoint
CREATE INDEX "productos_de_orden_lote_idx" ON "produccion"."productos_de_orden" USING btree ("lote_id") WHERE "produccion"."productos_de_orden"."lote_id" is not null;--> statement-breakpoint
CREATE INDEX "productos_de_version_articulo_idx" ON "produccion"."productos_de_version" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "productos_de_version_unidad_idx" ON "produccion"."productos_de_version" USING btree ("unidad_id");--> statement-breakpoint
CREATE UNIQUE INDEX "renglones_una_base" ON "produccion"."renglones" USING btree ("version_id") WHERE "produccion"."renglones"."es_base";--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_rinde_valido" CHECK ("produccion"."ordenes"."rinde" in ('un_producto', 'varios'));--> statement-breakpoint
ALTER TABLE "produccion"."ordenes" ADD CONSTRAINT "ordenes_terminada_completa" CHECK ("produccion"."ordenes"."estado" = 'abierta' or (
  "produccion"."ordenes"."costo_de_insumos" is not null and "produccion"."ordenes"."costo_total" is not null
  and case when "produccion"."ordenes"."rinde" = 'un_producto' then "produccion"."ordenes"."cantidad_producida" is not null
  and case when "produccion"."ordenes"."cantidad_producida" + "produccion"."ordenes"."cantidad_danada" > 0
    then "produccion"."ordenes"."documento_de_salida_id" is not null and "produccion"."ordenes"."documento_de_entrada_id" is not null
    else "produccion"."ordenes"."documento_de_salida_id" is null and "produccion"."ordenes"."documento_de_entrada_id" is null
  and "produccion"."ordenes"."lote_id" is null and "produccion"."ordenes"."mano_de_obra" = 0 and "produccion"."ordenes"."gastos_indirectos" = 0 and "produccion"."ordenes"."costo_total" = 0
  end else "produccion"."ordenes"."cantidad_producida" is null and "produccion"."ordenes"."cantidad_danada" = 0
  and "produccion"."ordenes"."lote_id" is null and "produccion"."ordenes"."vence_el" is null
  and (("produccion"."ordenes"."documento_de_salida_id" is not null and "produccion"."ordenes"."documento_de_entrada_id" is not null) or ("produccion"."ordenes"."documento_de_salida_id" is null and "produccion"."ordenes"."documento_de_entrada_id" is null
  and "produccion"."ordenes"."lote_id" is null and "produccion"."ordenes"."mano_de_obra" = 0 and "produccion"."ordenes"."gastos_indirectos" = 0 and "produccion"."ordenes"."costo_total" = 0)) end
));--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_rinde" CHECK ("produccion"."recetas"."rinde" in ('un_producto', 'varios'));--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_producto_segun_lo_que_rinde" CHECK (("produccion"."recetas"."rinde" = 'un_producto') = ("produccion"."recetas"."articulo_id" is not null));--> statement-breakpoint
ALTER TABLE "produccion"."recetas" ADD CONSTRAINT "recetas_varios_solo_por_lote" CHECK ("produccion"."recetas"."rinde" = 'un_producto' or "produccion"."recetas"."se_hace" = 'por_lote');--> statement-breakpoint
ALTER TABLE "produccion"."versiones" ADD CONSTRAINT "versiones_rendimiento_normal" CHECK ("produccion"."versiones"."rendimiento_normal" > 0);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."productos_de_orden" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "produccion"."productos_de_orden" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from produccion.ordenes p where p.id = productos_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from produccion.ordenes p where p.id = productos_de_orden.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "produccion"."productos_de_version" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);