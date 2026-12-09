CREATE SCHEMA "cultivos";
--> statement-breakpoint
CREATE TABLE "cultivos"."cultivos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"clase" text NOT NULL,
	"nombre_cientifico" text,
	"tratamiento_de_siembra" text,
	"dias_de_ciclo" integer,
	"meses_de_formacion" integer,
	"dias_a_primera_cosecha" integer,
	"vida_productiva_meses" integer,
	"unidad_de_rendimiento" text,
	"rendimiento_esperado" numeric(12, 2),
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cultivos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cultivos_clase_valida" CHECK ("cultivos"."cultivos"."clase" in ('anual', 'permanente', 'semipermanente')),
	CONSTRAINT "cultivos_tratamiento_valido" CHECK (("cultivos"."cultivos"."clase" = 'anual') = ("cultivos"."cultivos"."tratamiento_de_siembra" is null) and ("cultivos"."cultivos"."tratamiento_de_siembra" is null or "cultivos"."cultivos"."tratamiento_de_siembra" in ('plantacion', 'ciclo_productivo'))),
	CONSTRAINT "cultivos_tiempos_validos" CHECK ("cultivos"."cultivos"."dias_de_ciclo" between 1 and 3650 and "cultivos"."cultivos"."meses_de_formacion" between 1 and 240 and "cultivos"."cultivos"."dias_a_primera_cosecha" between 1 and 3650 and "cultivos"."cultivos"."vida_productiva_meses" between 1 and 1200),
	CONSTRAINT "cultivos_formacion_solo_de_plantas_que_duran" CHECK ("cultivos"."cultivos"."clase" <> 'anual' or ("cultivos"."cultivos"."meses_de_formacion" is null and "cultivos"."cultivos"."dias_a_primera_cosecha" is null and "cultivos"."cultivos"."vida_productiva_meses" is null)),
	CONSTRAINT "cultivos_rendimiento_valido" CHECK ("cultivos"."cultivos"."rendimiento_esperado" is null or "cultivos"."cultivos"."rendimiento_esperado" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."cultivos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."datos_de_insumos" (
	"articulo_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ingrediente_activo" text,
	"registro" text,
	"dias_de_carencia" integer,
	"dias_de_reingreso" integer,
	"categoria_toxicologica" text,
	"dosis_por_hectarea" numeric(14, 4),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "datos_de_insumos_pk" PRIMARY KEY("articulo_id","empresa_id"),
	CONSTRAINT "datos_de_insumos_carencia_valida" CHECK ("cultivos"."datos_de_insumos"."dias_de_carencia" between 0 and 365),
	CONSTRAINT "datos_de_insumos_reingreso_valido" CHECK ("cultivos"."datos_de_insumos"."dias_de_reingreso" between 0 and 30),
	CONSTRAINT "datos_de_insumos_toxicologica_valida" CHECK ("cultivos"."datos_de_insumos"."categoria_toxicologica" in ('ia', 'ib', 'ii', 'iii', 'iv', 'u')),
	CONSTRAINT "datos_de_insumos_dosis_valida" CHECK ("cultivos"."datos_de_insumos"."dosis_por_hectarea" is null or "cultivos"."datos_de_insumos"."dosis_por_hectarea" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."datos_de_insumos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."destinos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "destinos_id_empresa_unico" UNIQUE("id","empresa_id")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."destinos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."jornaleros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"dpi" text,
	"afiliado_igss" boolean DEFAULT false NOT NULL,
	"numero_de_afiliacion" text,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "jornaleros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "jornaleros_afiliacion_valida" CHECK ("cultivos"."jornaleros"."numero_de_afiliacion" is null or "cultivos"."jornaleros"."afiliado_igss")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."jornaleros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."productos_de_cultivo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cultivo_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"destino_id" uuid,
	"papel" text NOT NULL,
	"precio_de_referencia" numeric(15, 6),
	"costos_de_venta_estimados" numeric(5, 2),
	"cuenta_en_produccion" boolean DEFAULT false NOT NULL,
	"merma_normal_pct" numeric(5, 2),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "productos_de_cultivo_papel_valido" CHECK ("cultivos"."productos_de_cultivo"."papel" in ('principal', 'coproducto', 'subproducto')),
	CONSTRAINT "productos_de_cultivo_precio_valido" CHECK (("cultivos"."productos_de_cultivo"."precio_de_referencia" is null or "cultivos"."productos_de_cultivo"."precio_de_referencia" > 0) and ("cultivos"."productos_de_cultivo"."papel" = 'principal' or "cultivos"."productos_de_cultivo"."precio_de_referencia" is not null)),
	CONSTRAINT "productos_de_cultivo_porcentajes_validos" CHECK ("cultivos"."productos_de_cultivo"."costos_de_venta_estimados" between 0 and 100 and "cultivos"."productos_de_cultivo"."merma_normal_pct" between 0 and 90),
	CONSTRAINT "productos_de_cultivo_principal_cuenta" CHECK ("cultivos"."productos_de_cultivo"."papel" <> 'principal' or "cultivos"."productos_de_cultivo"."cuenta_en_produccion"),
	CONSTRAINT "productos_de_cultivo_subproducto_no_cuenta" CHECK ("cultivos"."productos_de_cultivo"."papel" <> 'subproducto' or not "cultivos"."productos_de_cultivo"."cuenta_en_produccion")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."productos_de_cultivo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."rubros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"orden" integer NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "rubros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "rubros_orden_valido" CHECK ("cultivos"."rubros"."orden" between 0 and 999)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."rubros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."tipos_de_labor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"rubro_id" uuid NOT NULL,
	"aplica_insumos" boolean DEFAULT false NOT NULL,
	"es_cosecha" boolean DEFAULT false NOT NULL,
	"es_transformacion" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "tipos_de_labor_id_empresa_unico" UNIQUE("id","empresa_id")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."variedades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cultivo_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "variedades_id_empresa_cultivo_unico" UNIQUE("id","empresa_id","cultivo_id")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."variedades" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."cultivos" ADD CONSTRAINT "cultivos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."datos_de_insumos" ADD CONSTRAINT "datos_de_insumos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."datos_de_insumos" ADD CONSTRAINT "datos_de_insumos_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."destinos" ADD CONSTRAINT "destinos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."jornaleros" ADD CONSTRAINT "jornaleros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."productos_de_cultivo" ADD CONSTRAINT "productos_de_cultivo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."productos_de_cultivo" ADD CONSTRAINT "productos_de_cultivo_cultivo_fk" FOREIGN KEY ("cultivo_id","empresa_id") REFERENCES "cultivos"."cultivos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."productos_de_cultivo" ADD CONSTRAINT "productos_de_cultivo_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."productos_de_cultivo" ADD CONSTRAINT "productos_de_cultivo_destino_fk" FOREIGN KEY ("destino_id","empresa_id") REFERENCES "cultivos"."destinos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."rubros" ADD CONSTRAINT "rubros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ADD CONSTRAINT "tipos_de_labor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ADD CONSTRAINT "tipos_de_labor_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."variedades" ADD CONSTRAINT "variedades_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."variedades" ADD CONSTRAINT "variedades_cultivo_fk" FOREIGN KEY ("cultivo_id","empresa_id") REFERENCES "cultivos"."cultivos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cultivos_nombre_unico" ON "cultivos"."cultivos" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "destinos_nombre_unico" ON "cultivos"."destinos" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "jornaleros_dpi_unico" ON "cultivos"."jornaleros" USING btree ("empresa_id","dpi") WHERE "cultivos"."jornaleros"."dpi" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "productos_de_cultivo_unico" ON "cultivos"."productos_de_cultivo" USING btree ("cultivo_id","articulo_id",coalesce("destino_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE UNIQUE INDEX "productos_de_cultivo_un_principal" ON "cultivos"."productos_de_cultivo" USING btree ("cultivo_id",coalesce("destino_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "cultivos"."productos_de_cultivo"."papel" = 'principal';--> statement-breakpoint
CREATE INDEX "productos_de_cultivo_articulo_idx" ON "cultivos"."productos_de_cultivo" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "productos_de_cultivo_destino_idx" ON "cultivos"."productos_de_cultivo" USING btree ("destino_id") WHERE "cultivos"."productos_de_cultivo"."destino_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "rubros_nombre_unico" ON "cultivos"."rubros" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "tipos_de_labor_nombre_unico" ON "cultivos"."tipos_de_labor" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "tipos_de_labor_rubro_idx" ON "cultivos"."tipos_de_labor" USING btree ("rubro_id");--> statement-breakpoint
CREATE UNIQUE INDEX "variedades_nombre_unico" ON "cultivos"."variedades" USING btree ("cultivo_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "variedades_cultivo_idx" ON "cultivos"."variedades" USING btree ("cultivo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."cultivos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."datos_de_insumos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."destinos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."jornaleros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."productos_de_cultivo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."rubros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."tipos_de_labor" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."variedades" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);