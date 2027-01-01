CREATE SCHEMA "compras";
--> statement-breakpoint
CREATE TABLE "compras"."lineas_de_ordenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"numero" smallint NOT NULL,
	"tipo" text NOT NULL,
	"destino_del_costo" text NOT NULL,
	"concepto_id" uuid NOT NULL,
	"descripcion" text NOT NULL,
	"articulo_id" uuid,
	"unidad_id" uuid,
	"combustible_id" uuid,
	"galones" numeric(14, 3),
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(15, 6),
	"monto_estimado" numeric(14, 2),
	"total" numeric(14, 2) NOT NULL,
	"precio_con_iva" boolean NOT NULL,
	"exento" boolean DEFAULT false NOT NULL,
	"tratamiento_de_iva" text NOT NULL,
	"costo" numeric(14, 2) NOT NULL,
	"cantidad_cerrada" numeric(14, 4) DEFAULT '0' NOT NULL,
	"motivo_de_cierre" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_ordenes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "lineas_de_ordenes_numero_unico" UNIQUE("orden_id","numero"),
	CONSTRAINT "lineas_de_ordenes_tipo" CHECK ("compras"."lineas_de_ordenes"."tipo" in ('bien', 'servicio')),
	CONSTRAINT "lineas_de_ordenes_destino" CHECK ("compras"."lineas_de_ordenes"."destino_del_costo" in ('gasto', 'inventario', 'activo_fijo')),
	CONSTRAINT "lineas_de_ordenes_tratamiento" CHECK ("compras"."lineas_de_ordenes"."tratamiento_de_iva" in ('con_credito', 'empresa_sin_credito', 'proveedor_sin_credito', 'regimen_desconocido')),
	CONSTRAINT "lineas_de_ordenes_servicio_sin_bodega" CHECK ("compras"."lineas_de_ordenes"."tipo" <> 'servicio' or ("compras"."lineas_de_ordenes"."destino_del_costo" <> 'inventario' and "compras"."lineas_de_ordenes"."articulo_id" is null and "compras"."lineas_de_ordenes"."combustible_id" is null)),
	CONSTRAINT "lineas_de_ordenes_combustible_completo" CHECK (("compras"."lineas_de_ordenes"."combustible_id" is null) = ("compras"."lineas_de_ordenes"."galones" is null)),
	CONSTRAINT "lineas_de_ordenes_cantidad" CHECK ("compras"."lineas_de_ordenes"."cantidad" > 0),
	CONSTRAINT "lineas_de_ordenes_cerrada" CHECK ("compras"."lineas_de_ordenes"."cantidad_cerrada" >= 0 and "compras"."lineas_de_ordenes"."cantidad_cerrada" <= "compras"."lineas_de_ordenes"."cantidad"),
	CONSTRAINT "lineas_de_ordenes_un_precio" CHECK ("compras"."lineas_de_ordenes"."precio_unitario" is null or "compras"."lineas_de_ordenes"."monto_estimado" is null),
	CONSTRAINT "lineas_de_ordenes_montos" CHECK ("compras"."lineas_de_ordenes"."total" >= 0 and "compras"."lineas_de_ordenes"."costo" >= 0 and "compras"."lineas_de_ordenes"."costo" <= "compras"."lineas_de_ordenes"."total"),
	CONSTRAINT "lineas_de_ordenes_descripcion_largo" CHECK (char_length(btrim("compras"."lineas_de_ordenes"."descripcion")) between 1 and 300),
	CONSTRAINT "lineas_de_ordenes_motivo_largo" CHECK ("compras"."lineas_de_ordenes"."motivo_de_cierre" is null or char_length("compras"."lineas_de_ordenes"."motivo_de_cierre") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "compras"."ordenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer,
	"anio_de_numero" smallint,
	"proveedor_id" uuid NOT NULL,
	"cuenta_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"fecha_esperada" date,
	"enviada_en" timestamp with time zone,
	"localidad_id" uuid,
	"departamento_id" uuid,
	"moneda" char(3) NOT NULL,
	"tipo_de_cambio_pactado" numeric(14, 6),
	"tipo_de_cambio_oficial" numeric(16, 8) NOT NULL,
	"total_con_iva" numeric(14, 2) NOT NULL,
	"total_en_quetzales" numeric(14, 2) NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"version" smallint DEFAULT 1 NOT NULL,
	"condiciones" text,
	"observaciones" text,
	"cerrada_por" uuid,
	"cerrada_en" timestamp with time zone,
	"motivo_de_cierre" text,
	"anulada_por" uuid,
	"anulada_en" timestamp with time zone,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ordenes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ordenes_estado_valido" CHECK ("compras"."ordenes"."estado" in ('borrador', 'por_autorizar', 'vigente', 'cerrada', 'anulada')),
	CONSTRAINT "ordenes_numero_completo" CHECK (("compras"."ordenes"."numero" is null) = ("compras"."ordenes"."anio_de_numero" is null)),
	CONSTRAINT "ordenes_numero_segun_estado" CHECK ("compras"."ordenes"."estado" in ('borrador', 'anulada') or "compras"."ordenes"."numero" is not null),
	CONSTRAINT "ordenes_envio_con_numero" CHECK (("compras"."ordenes"."numero" is null) = ("compras"."ordenes"."enviada_en" is null)),
	CONSTRAINT "ordenes_cierre_completo" CHECK (("compras"."ordenes"."estado" = 'cerrada') = ("compras"."ordenes"."cerrada_por" is not null) and ("compras"."ordenes"."cerrada_por" is null) = ("compras"."ordenes"."cerrada_en" is null) and ("compras"."ordenes"."cerrada_en" is null) = ("compras"."ordenes"."motivo_de_cierre" is null)),
	CONSTRAINT "ordenes_anulacion_completa" CHECK (("compras"."ordenes"."estado" = 'anulada') = ("compras"."ordenes"."anulada_por" is not null) and ("compras"."ordenes"."anulada_por" is null) = ("compras"."ordenes"."anulada_en" is null) and ("compras"."ordenes"."anulada_en" is null) = ("compras"."ordenes"."motivo_de_anulacion" is null)),
	CONSTRAINT "ordenes_version_positiva" CHECK ("compras"."ordenes"."version" >= 1),
	CONSTRAINT "ordenes_montos_no_negativos" CHECK ("compras"."ordenes"."total_con_iva" >= 0 and "compras"."ordenes"."total_en_quetzales" >= 0),
	CONSTRAINT "ordenes_tipo_pactado" CHECK ("compras"."ordenes"."tipo_de_cambio_pactado" is null or "compras"."ordenes"."tipo_de_cambio_pactado" > 0),
	CONSTRAINT "ordenes_fecha_esperada" CHECK ("compras"."ordenes"."fecha_esperada" is null or "compras"."ordenes"."fecha_esperada" >= "compras"."ordenes"."fecha"),
	CONSTRAINT "ordenes_condiciones_largo" CHECK (("compras"."ordenes"."condiciones" is null or (char_length("compras"."ordenes"."condiciones") between 1 and 500 and "compras"."ordenes"."condiciones" = btrim("compras"."ordenes"."condiciones")))),
	CONSTRAINT "ordenes_observaciones_largo" CHECK (("compras"."ordenes"."observaciones" is null or (char_length("compras"."ordenes"."observaciones") between 1 and 500 and "compras"."ordenes"."observaciones" = btrim("compras"."ordenes"."observaciones")))),
	CONSTRAINT "ordenes_motivo_de_cierre_largo" CHECK (("compras"."ordenes"."motivo_de_cierre" is null or (char_length("compras"."ordenes"."motivo_de_cierre") between 1 and 300 and "compras"."ordenes"."motivo_de_cierre" = btrim("compras"."ordenes"."motivo_de_cierre")))),
	CONSTRAINT "ordenes_motivo_de_anulacion_largo" CHECK (("compras"."ordenes"."motivo_de_anulacion" is null or (char_length("compras"."ordenes"."motivo_de_anulacion") between 1 and 300 and "compras"."ordenes"."motivo_de_anulacion" = btrim("compras"."ordenes"."motivo_de_anulacion"))))
);
--> statement-breakpoint
ALTER TABLE "compras"."ordenes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "compras"."versiones_de_ordenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"version" smallint NOT NULL,
	"contenido" jsonb NOT NULL,
	"total_en_quetzales" numeric(14, 2) NOT NULL,
	"personas_pedidas" smallint DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "versiones_de_ordenes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "versiones_de_ordenes_unica" UNIQUE("orden_id","version"),
	CONSTRAINT "versiones_de_ordenes_personas" CHECK ("compras"."versiones_de_ordenes"."personas_pedidas" >= 0)
);
--> statement-breakpoint
ALTER TABLE "compras"."versiones_de_ordenes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "compras"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "libro_de_compras"."conceptos_de_gasto"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_unidad_fk" FOREIGN KEY ("unidad_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_ordenes" ADD CONSTRAINT "lineas_de_ordenes_combustible_fk" FOREIGN KEY ("combustible_id","empresa_id") REFERENCES "libro_de_compras"."combustibles"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."ordenes" ADD CONSTRAINT "ordenes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."ordenes" ADD CONSTRAINT "ordenes_proveedor_fk" FOREIGN KEY ("proveedor_id","cuenta_id") REFERENCES "terceros"."proveedores"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."ordenes" ADD CONSTRAINT "ordenes_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."ordenes" ADD CONSTRAINT "ordenes_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."versiones_de_ordenes" ADD CONSTRAINT "versiones_de_ordenes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."versiones_de_ordenes" ADD CONSTRAINT "versiones_de_ordenes_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "compras"."ordenes"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_empresa_idx" ON "compras"."lineas_de_ordenes" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_orden_idx" ON "compras"."lineas_de_ordenes" USING btree ("orden_id","empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_concepto_idx" ON "compras"."lineas_de_ordenes" USING btree ("concepto_id","empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_articulo_idx" ON "compras"."lineas_de_ordenes" USING btree ("articulo_id","empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_unidad_idx" ON "compras"."lineas_de_ordenes" USING btree ("unidad_id","empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ordenes_combustible_idx" ON "compras"."lineas_de_ordenes" USING btree ("combustible_id","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ordenes_numero_unico" ON "compras"."ordenes" USING btree ("empresa_id","anio_de_numero","numero");--> statement-breakpoint
CREATE INDEX "ordenes_fecha_idx" ON "compras"."ordenes" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "ordenes_proveedor_idx" ON "compras"."ordenes" USING btree ("proveedor_id","cuenta_id");--> statement-breakpoint
CREATE INDEX "ordenes_localidad_idx" ON "compras"."ordenes" USING btree ("localidad_id","empresa_id");--> statement-breakpoint
CREATE INDEX "ordenes_departamento_idx" ON "compras"."ordenes" USING btree ("departamento_id","empresa_id");--> statement-breakpoint
CREATE INDEX "versiones_de_ordenes_empresa_idx" ON "compras"."versiones_de_ordenes" USING btree ("empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."lineas_de_ordenes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "compras"."lineas_de_ordenes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.ordenes p where p.id = lineas_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.ordenes p where p.id = lineas_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."ordenes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "compras"."ordenes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."versiones_de_ordenes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "compras"."versiones_de_ordenes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.ordenes p where p.id = versiones_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.ordenes p where p.id = versiones_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));