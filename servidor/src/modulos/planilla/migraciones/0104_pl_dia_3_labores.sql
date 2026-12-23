CREATE TABLE "planilla"."formas_de_labor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"labor_id" uuid NOT NULL,
	"variante" text,
	"forma" text NOT NULL,
	"unidad" text,
	"medida" text,
	"usa_jornal_de_la_persona" boolean NOT NULL,
	"se_suma_al_dia" boolean DEFAULT false NOT NULL,
	"cantidad_propuesta" text DEFAULT 'por_persona' NOT NULL,
	"m2_por_unidad" numeric(14, 4),
	"concepto_id" uuid NOT NULL,
	"predeterminada" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "formas_de_labor_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "formas_de_labor_forma_valida" CHECK ("planilla"."formas_de_labor"."forma" in ('dia', 'hora', 'destajo')),
	CONSTRAINT "formas_de_labor_cantidad_valida" CHECK ("planilla"."formas_de_labor"."cantidad_propuesta" in ('por_persona', 'total_del_grupo')),
	CONSTRAINT "formas_de_labor_variante_valida" CHECK (("planilla"."formas_de_labor"."variante" is null or (char_length("planilla"."formas_de_labor"."variante") between 1 and 40 and "planilla"."formas_de_labor"."variante" = btrim("planilla"."formas_de_labor"."variante")))),
	CONSTRAINT "formas_de_labor_unidad_valida" CHECK (("planilla"."formas_de_labor"."unidad" is null or (char_length("planilla"."formas_de_labor"."unidad") between 1 and 30 and "planilla"."formas_de_labor"."unidad" = btrim("planilla"."formas_de_labor"."unidad")))),
	CONSTRAINT "formas_de_labor_medida_valida" CHECK (("planilla"."formas_de_labor"."medida" is null or (char_length("planilla"."formas_de_labor"."medida") between 1 and 60 and "planilla"."formas_de_labor"."medida" = btrim("planilla"."formas_de_labor"."medida")))),
	CONSTRAINT "formas_de_labor_area_valida" CHECK ("planilla"."formas_de_labor"."m2_por_unidad" is null or "planilla"."formas_de_labor"."m2_por_unidad" > 0),
	CONSTRAINT "formas_de_labor_unidad_segun_forma" CHECK (("planilla"."formas_de_labor"."forma" = 'destajo') = ("planilla"."formas_de_labor"."unidad" is not null)),
	CONSTRAINT "formas_de_labor_jornal_segun_forma" CHECK ("planilla"."formas_de_labor"."forma" <> 'destajo' or not "planilla"."formas_de_labor"."usa_jornal_de_la_persona"),
	CONSTRAINT "formas_de_labor_suma_segun_forma" CHECK ("planilla"."formas_de_labor"."forma" = 'destajo' or not "planilla"."formas_de_labor"."se_suma_al_dia"),
	CONSTRAINT "formas_de_labor_cantidad_segun_forma" CHECK ("planilla"."formas_de_labor"."forma" = 'destajo' or "planilla"."formas_de_labor"."cantidad_propuesta" = 'por_persona')
);
--> statement-breakpoint
ALTER TABLE "planilla"."formas_de_labor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."labores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"destino_del_costo" text,
	"actividad" text,
	"construccion_o_mejora" boolean DEFAULT false NOT NULL,
	"peligrosa" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "labores_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "labores_nombre_valido" CHECK (char_length("planilla"."labores"."nombre") between 1 and 60 and "planilla"."labores"."nombre" = btrim("planilla"."labores"."nombre")),
	CONSTRAINT "labores_destino_valido" CHECK ("planilla"."labores"."destino_del_costo" is null or "planilla"."labores"."destino_del_costo" in ('administracion', 'ventas', 'produccion', 'comun_del_campo')),
	CONSTRAINT "labores_actividad_valida" CHECK ("planilla"."labores"."actividad" is null or "planilla"."labores"."actividad" in ('agricola', 'no_agricola', 'exportadora_maquila'))
);
--> statement-breakpoint
ALTER TABLE "planilla"."labores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."precios_de_labor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"forma_de_labor_id" uuid NOT NULL,
	"localidad_id" uuid,
	"precio" numeric(14, 4) NOT NULL,
	"vigente_desde" date NOT NULL,
	"motivo" text,
	"acuerdo_firmado_en" date,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "precios_de_labor_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "precios_de_labor_precio_valido" CHECK ("planilla"."precios_de_labor"."precio" > 0),
	CONSTRAINT "precios_de_labor_motivo_valido" CHECK ("planilla"."precios_de_labor"."motivo" is null or char_length("planilla"."precios_de_labor"."motivo") between 10 and 300),
	CONSTRAINT "precios_de_labor_estado_valido" CHECK ("planilla"."precios_de_labor"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "precios_de_labor_anulacion_completa" CHECK (("planilla"."precios_de_labor"."estado" = 'anulado') = ("planilla"."precios_de_labor"."anulado_en" is not null) and ("planilla"."precios_de_labor"."anulado_en" is not null) = ("planilla"."precios_de_labor"."anulado_por" is not null) and ("planilla"."precios_de_labor"."anulado_por" is not null) = ("planilla"."precios_de_labor"."motivo_de_anulacion" is not null)),
	CONSTRAINT "precios_de_labor_motivo_de_anulacion_rango" CHECK ("planilla"."precios_de_labor"."motivo_de_anulacion" is null or char_length("planilla"."precios_de_labor"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."precios_de_labor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."formas_de_labor" ADD CONSTRAINT "formas_de_labor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."formas_de_labor" ADD CONSTRAINT "formas_de_labor_labor_fk" FOREIGN KEY ("labor_id","empresa_id") REFERENCES "planilla"."labores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."formas_de_labor" ADD CONSTRAINT "formas_de_labor_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."labores" ADD CONSTRAINT "labores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."precios_de_labor" ADD CONSTRAINT "precios_de_labor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."precios_de_labor" ADD CONSTRAINT "precios_de_labor_forma_fk" FOREIGN KEY ("forma_de_labor_id","empresa_id") REFERENCES "planilla"."formas_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."precios_de_labor" ADD CONSTRAINT "precios_de_labor_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "formas_de_labor_labor_idx" ON "planilla"."formas_de_labor" USING btree ("labor_id");--> statement-breakpoint
CREATE INDEX "formas_de_labor_concepto_idx" ON "planilla"."formas_de_labor" USING btree ("concepto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formas_de_labor_unica" ON "planilla"."formas_de_labor" USING btree ("empresa_id","labor_id","forma",core.nombre_normalizado(coalesce("variante", '')),core.nombre_normalizado(coalesce("unidad", '')));--> statement-breakpoint
CREATE UNIQUE INDEX "formas_de_labor_predeterminada_unica" ON "planilla"."formas_de_labor" USING btree ("labor_id") WHERE "planilla"."formas_de_labor"."predeterminada" and "planilla"."formas_de_labor"."activo";--> statement-breakpoint
CREATE UNIQUE INDEX "labores_nombre_unico" ON "planilla"."labores" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "precios_de_labor_vigencia_unica" ON "planilla"."precios_de_labor" USING btree ("empresa_id","forma_de_labor_id",coalesce("localidad_id", '00000000-0000-0000-0000-000000000000'::uuid),"vigente_desde") WHERE "planilla"."precios_de_labor"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "precios_de_labor_forma_idx" ON "planilla"."precios_de_labor" USING btree ("forma_de_labor_id","vigente_desde" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."formas_de_labor" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."labores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."precios_de_labor" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);