CREATE TABLE "cultivos"."ciclos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"cultivo_id" uuid NOT NULL,
	"variedad_id" uuid,
	"destino_id" uuid,
	"plantacion_id" uuid,
	"asociado_a_ciclo_id" uuid,
	"dividido_de_ciclo_id" uuid,
	"fecha_de_siembra_planeada" date NOT NULL,
	"fecha_de_siembra" date,
	"fecha_de_cosecha_esperada" date,
	"produccion_esperada" numeric(14, 4),
	"estado" text DEFAULT 'planificado' NOT NULL,
	"fecha_de_cierre" date,
	"saldo_inicial_en" date,
	"observaciones" text,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ciclos_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "ciclos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ciclos_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "ciclos_codigo_valido" CHECK ("cultivos"."ciclos"."codigo" ~ '^[A-Z0-9-]{1,20}$'),
	CONSTRAINT "ciclos_nombre_valido" CHECK (char_length("cultivos"."ciclos"."nombre") between 1 and 120 and "cultivos"."ciclos"."nombre" = btrim("cultivos"."ciclos"."nombre")),
	CONSTRAINT "ciclos_clase_valida" CHECK ("cultivos"."ciclos"."clase" in ('anual', 'formacion', 'campana', 'productivo')),
	CONSTRAINT "ciclos_estado_valido" CHECK ("cultivos"."ciclos"."estado" in ('planificado', 'en_curso', 'cerrado', 'anulado')),
	CONSTRAINT "ciclos_plantacion_de_su_clase" CHECK (("cultivos"."ciclos"."clase" in ('anual', 'productivo')) = ("cultivos"."ciclos"."plantacion_id" is null)),
	CONSTRAINT "ciclos_asociado_distinto" CHECK ("cultivos"."ciclos"."asociado_a_ciclo_id" is null or "cultivos"."ciclos"."asociado_a_ciclo_id" <> "cultivos"."ciclos"."id"),
	CONSTRAINT "ciclos_dividido_distinto" CHECK ("cultivos"."ciclos"."dividido_de_ciclo_id" is null or "cultivos"."ciclos"."dividido_de_ciclo_id" <> "cultivos"."ciclos"."id"),
	CONSTRAINT "ciclos_cosecha_esperada_valida" CHECK ("cultivos"."ciclos"."fecha_de_cosecha_esperada" is null or "cultivos"."ciclos"."fecha_de_cosecha_esperada" >= "cultivos"."ciclos"."fecha_de_siembra_planeada"),
	CONSTRAINT "ciclos_produccion_esperada_valida" CHECK ("cultivos"."ciclos"."produccion_esperada" is null or "cultivos"."ciclos"."produccion_esperada" > 0),
	CONSTRAINT "ciclos_cierre_de_su_estado" CHECK (("cultivos"."ciclos"."estado" = 'cerrado') = ("cultivos"."ciclos"."fecha_de_cierre" is not null)),
	CONSTRAINT "ciclos_observaciones_validas" CHECK (("cultivos"."ciclos"."observaciones" is null or (char_length("cultivos"."ciclos"."observaciones") between 1 and 500 and "cultivos"."ciclos"."observaciones" = btrim("cultivos"."ciclos"."observaciones")))),
	CONSTRAINT "ciclos_anulacion_completa" CHECK (("cultivos"."ciclos"."estado" = 'anulado') = ("cultivos"."ciclos"."anulado_en" is not null) and ("cultivos"."ciclos"."anulado_en" is not null) = ("cultivos"."ciclos"."anulado_por" is not null) and ("cultivos"."ciclos"."anulado_por" is not null) = ("cultivos"."ciclos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "ciclos_motivo_de_anulacion_rango" CHECK ("cultivos"."ciclos"."motivo_de_anulacion" is null or char_length("cultivos"."ciclos"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "ciclos_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."ciclos"."estado" = 'anulado') = ("cultivos"."ciclos"."fecha_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."parcelas_de_ciclos" (
	"ciclo_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"area_sembrada_m_2" numeric(14, 2) NOT NULL,
	"cantidad_original" numeric(16, 4),
	"unidad_original" text,
	"varas_por_lado_de_cuerda" smallint,
	"factor_de_ocupacion" numeric(3, 2) DEFAULT '1' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "parcelas_de_ciclos_pk" PRIMARY KEY("ciclo_id","parcela_id"),
	CONSTRAINT "parcelas_de_ciclos_area_valida" CHECK ("cultivos"."parcelas_de_ciclos"."area_sembrada_m_2" > 0),
	CONSTRAINT "parcelas_de_ciclos_factor_valido" CHECK ("cultivos"."parcelas_de_ciclos"."factor_de_ocupacion" between 0 and 1),
	CONSTRAINT "parcelas_de_ciclos_unidad_valida" CHECK (("cultivos"."parcelas_de_ciclos"."cantidad_original" is null) = ("cultivos"."parcelas_de_ciclos"."unidad_original" is null) and ("cultivos"."parcelas_de_ciclos"."unidad_original" is null or "cultivos"."parcelas_de_ciclos"."unidad_original" in ('m2', 'hectarea', 'manzana', 'cuerda', 'vara_cuadrada', 'caballeria'))),
	CONSTRAINT "parcelas_de_ciclos_varas_validas" CHECK (("cultivos"."parcelas_de_ciclos"."unidad_original" = 'cuerda') = ("cultivos"."parcelas_de_ciclos"."varas_por_lado_de_cuerda" is not null) and ("cultivos"."parcelas_de_ciclos"."varas_por_lado_de_cuerda" is null or "cultivos"."parcelas_de_ciclos"."varas_por_lado_de_cuerda" between 1 and 100))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_ciclos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."parcelas_de_plantaciones" (
	"plantacion_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"superficie_m_2" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "parcelas_de_plantaciones_pk" PRIMARY KEY("plantacion_id","parcela_id"),
	CONSTRAINT "parcelas_de_plantaciones_superficie_valida" CHECK ("cultivos"."parcelas_de_plantaciones"."superficie_m_2" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_plantaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."plantaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"cultivo_id" uuid NOT NULL,
	"variedad_id" uuid,
	"fecha_de_siembra" date NOT NULL,
	"plantas" integer,
	"distanciamiento" text,
	"estado" text DEFAULT 'en_formacion' NOT NULL,
	"fecha_de_inicio_de_produccion" date,
	"activo_fijo_id" uuid,
	"fecha_de_retiro" date,
	"causa_de_retiro" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "plantaciones_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "plantaciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "plantaciones_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "plantaciones_codigo_valido" CHECK ("cultivos"."plantaciones"."codigo" ~ '^[A-Z0-9-]{1,20}$'),
	CONSTRAINT "plantaciones_estado_valido" CHECK ("cultivos"."plantaciones"."estado" in ('en_formacion', 'en_produccion', 'retirada')),
	CONSTRAINT "plantaciones_plantas_validas" CHECK ("cultivos"."plantaciones"."plantas" is null or "cultivos"."plantaciones"."plantas" > 0),
	CONSTRAINT "plantaciones_distanciamiento_valido" CHECK (("cultivos"."plantaciones"."distanciamiento" is null or (char_length("cultivos"."plantaciones"."distanciamiento") between 1 and 40 and "cultivos"."plantaciones"."distanciamiento" = btrim("cultivos"."plantaciones"."distanciamiento")))),
	CONSTRAINT "plantaciones_observaciones_validas" CHECK (("cultivos"."plantaciones"."observaciones" is null or (char_length("cultivos"."plantaciones"."observaciones") between 1 and 500 and "cultivos"."plantaciones"."observaciones" = btrim("cultivos"."plantaciones"."observaciones")))),
	CONSTRAINT "plantaciones_inicio_de_produccion_de_su_estado" CHECK (("cultivos"."plantaciones"."estado" <> 'en_formacion') = ("cultivos"."plantaciones"."fecha_de_inicio_de_produccion" is not null) and ("cultivos"."plantaciones"."fecha_de_inicio_de_produccion" is null or "cultivos"."plantaciones"."fecha_de_inicio_de_produccion" >= "cultivos"."plantaciones"."fecha_de_siembra")),
	CONSTRAINT "plantaciones_retiro_completo" CHECK (("cultivos"."plantaciones"."estado" = 'retirada') = ("cultivos"."plantaciones"."fecha_de_retiro" is not null) and ("cultivos"."plantaciones"."fecha_de_retiro" is not null) = ("cultivos"."plantaciones"."causa_de_retiro" is not null)),
	CONSTRAINT "plantaciones_causa_de_retiro_valida" CHECK (("cultivos"."plantaciones"."causa_de_retiro" is null or (char_length("cultivos"."plantaciones"."causa_de_retiro") between 1 and 300 and "cultivos"."plantaciones"."causa_de_retiro" = btrim("cultivos"."plantaciones"."causa_de_retiro"))))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."renglones_de_presupuesto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"tipo_de_labor_id" uuid,
	"articulo_id" uuid,
	"concepto" text NOT NULL,
	"mes" date NOT NULL,
	"cantidad" numeric(14, 4),
	"unidad" text,
	"costo_unitario" numeric(15, 6),
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_presupuesto_concepto_valido" CHECK (char_length("cultivos"."renglones_de_presupuesto"."concepto") between 1 and 120 and "cultivos"."renglones_de_presupuesto"."concepto" = btrim("cultivos"."renglones_de_presupuesto"."concepto")),
	CONSTRAINT "renglones_de_presupuesto_mes_valido" CHECK (extract(day from "cultivos"."renglones_de_presupuesto"."mes") = 1),
	CONSTRAINT "renglones_de_presupuesto_monto_valido" CHECK ("cultivos"."renglones_de_presupuesto"."monto" >= 0),
	CONSTRAINT "renglones_de_presupuesto_cantidad_valida" CHECK (("cultivos"."renglones_de_presupuesto"."cantidad" is null or "cultivos"."renglones_de_presupuesto"."cantidad" > 0) and ("cultivos"."renglones_de_presupuesto"."costo_unitario" is null or "cultivos"."renglones_de_presupuesto"."costo_unitario" >= 0)),
	CONSTRAINT "renglones_de_presupuesto_unidad_valida" CHECK ("cultivos"."renglones_de_presupuesto"."unidad" is null or (char_length("cultivos"."renglones_de_presupuesto"."unidad") between 1 and 20 and "cultivos"."renglones_de_presupuesto"."unidad" = btrim("cultivos"."renglones_de_presupuesto"."unidad"))),
	CONSTRAINT "renglones_de_presupuesto_monto_calculado" CHECK ("cultivos"."renglones_de_presupuesto"."cantidad" is null or "cultivos"."renglones_de_presupuesto"."costo_unitario" is null or "cultivos"."renglones_de_presupuesto"."monto" = round("cultivos"."renglones_de_presupuesto"."cantidad" * "cultivos"."renglones_de_presupuesto"."costo_unitario", 2))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_cultivo_fk" FOREIGN KEY ("cultivo_id","empresa_id") REFERENCES "cultivos"."cultivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_variedad_fk" FOREIGN KEY ("variedad_id","empresa_id","cultivo_id") REFERENCES "cultivos"."variedades"("id","empresa_id","cultivo_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_destino_fk" FOREIGN KEY ("destino_id","empresa_id") REFERENCES "cultivos"."destinos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_plantacion_fk" FOREIGN KEY ("plantacion_id","empresa_id","localidad_id") REFERENCES "cultivos"."plantaciones"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_asociado_fk" FOREIGN KEY ("asociado_a_ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_dividido_de_fk" FOREIGN KEY ("dividido_de_ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_ciclos" ADD CONSTRAINT "parcelas_de_ciclos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_ciclos" ADD CONSTRAINT "parcelas_de_ciclos_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_ciclos" ADD CONSTRAINT "parcelas_de_ciclos_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_plantaciones" ADD CONSTRAINT "parcelas_de_plantaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_plantaciones" ADD CONSTRAINT "parcelas_de_plantaciones_plantacion_fk" FOREIGN KEY ("plantacion_id","empresa_id","localidad_id") REFERENCES "cultivos"."plantaciones"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."parcelas_de_plantaciones" ADD CONSTRAINT "parcelas_de_plantaciones_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ADD CONSTRAINT "plantaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ADD CONSTRAINT "plantaciones_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ADD CONSTRAINT "plantaciones_cultivo_fk" FOREIGN KEY ("cultivo_id","empresa_id") REFERENCES "cultivos"."cultivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ADD CONSTRAINT "plantaciones_variedad_fk" FOREIGN KEY ("variedad_id","empresa_id","cultivo_id") REFERENCES "cultivos"."variedades"("id","empresa_id","cultivo_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."plantaciones" ADD CONSTRAINT "plantaciones_activo_fijo_fk" FOREIGN KEY ("activo_fijo_id","empresa_id") REFERENCES "activos_fijos"."activos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ADD CONSTRAINT "renglones_de_presupuesto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ADD CONSTRAINT "renglones_de_presupuesto_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ADD CONSTRAINT "renglones_de_presupuesto_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ADD CONSTRAINT "renglones_de_presupuesto_tipo_de_labor_fk" FOREIGN KEY ("tipo_de_labor_id","empresa_id") REFERENCES "cultivos"."tipos_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_presupuesto" ADD CONSTRAINT "renglones_de_presupuesto_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ciclos_una_formacion_por_plantacion" ON "cultivos"."ciclos" USING btree ("plantacion_id") WHERE "cultivos"."ciclos"."clase" = 'formacion' and "cultivos"."ciclos"."estado" <> 'anulado';--> statement-breakpoint
CREATE INDEX "ciclos_localidad_estado_idx" ON "cultivos"."ciclos" USING btree ("empresa_id","localidad_id","estado");--> statement-breakpoint
CREATE INDEX "ciclos_cultivo_idx" ON "cultivos"."ciclos" USING btree ("cultivo_id");--> statement-breakpoint
CREATE INDEX "ciclos_plantacion_idx" ON "cultivos"."ciclos" USING btree ("plantacion_id") WHERE "cultivos"."ciclos"."plantacion_id" is not null;--> statement-breakpoint
CREATE INDEX "ciclos_destino_idx" ON "cultivos"."ciclos" USING btree ("destino_id") WHERE "cultivos"."ciclos"."destino_id" is not null;--> statement-breakpoint
CREATE INDEX "ciclos_dividido_de_idx" ON "cultivos"."ciclos" USING btree ("dividido_de_ciclo_id") WHERE "cultivos"."ciclos"."dividido_de_ciclo_id" is not null;--> statement-breakpoint
CREATE INDEX "parcelas_de_ciclos_parcela_idx" ON "cultivos"."parcelas_de_ciclos" USING btree ("parcela_id");--> statement-breakpoint
CREATE INDEX "parcelas_de_plantaciones_parcela_idx" ON "cultivos"."parcelas_de_plantaciones" USING btree ("parcela_id");--> statement-breakpoint
CREATE INDEX "plantaciones_localidad_idx" ON "cultivos"."plantaciones" USING btree ("empresa_id","localidad_id","estado");--> statement-breakpoint
CREATE INDEX "plantaciones_cultivo_idx" ON "cultivos"."plantaciones" USING btree ("cultivo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "plantaciones_activo_fijo_unico" ON "cultivos"."plantaciones" USING btree ("activo_fijo_id") WHERE "cultivos"."plantaciones"."activo_fijo_id" is not null;--> statement-breakpoint
CREATE INDEX "renglones_de_presupuesto_ciclo_mes_idx" ON "cultivos"."renglones_de_presupuesto" USING btree ("ciclo_id","mes");--> statement-breakpoint
CREATE INDEX "renglones_de_presupuesto_rubro_idx" ON "cultivos"."renglones_de_presupuesto" USING btree ("rubro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."ciclos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."ciclos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."parcelas_de_ciclos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."parcelas_de_ciclos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."parcelas_de_plantaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."parcelas_de_plantaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."plantaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."plantaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."renglones_de_presupuesto" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."renglones_de_presupuesto" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));