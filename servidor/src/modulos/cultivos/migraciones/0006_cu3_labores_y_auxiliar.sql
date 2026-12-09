ALTER TABLE "cultivos"."parcelas_de_ciclos" ADD CONSTRAINT "parcelas_de_ciclos_ciclo_parcela_empresa_unico" UNIQUE("ciclo_id","parcela_id","empresa_id");--> statement-breakpoint
CREATE TABLE "cultivos"."costos_del_ciclo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"rubro_id" uuid,
	"origen" text NOT NULL,
	"origen_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"es_reversa" boolean DEFAULT false NOT NULL,
	"parcela_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "costos_del_ciclo_origen_unico" UNIQUE("origen","origen_id","es_reversa"),
	CONSTRAINT "costos_del_ciclo_origen_valido" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'cosecha', 'perdida', 'liquidacion', 'traslado_a_activo')),
	CONSTRAINT "costos_del_ciclo_monto_valido" CHECK ("cultivos"."costos_del_ciclo"."monto" <> 0),
	CONSTRAINT "costos_del_ciclo_rubro_de_su_origen" CHECK (("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'liquidacion', 'traslado_a_activo')) = ("cultivos"."costos_del_ciclo"."rubro_id" is null)),
	CONSTRAINT "costos_del_ciclo_signo_de_su_origen" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('recalculo_de_insumos', 'liquidacion') or ("cultivos"."costos_del_ciclo"."monto" > 0) = ("cultivos"."costos_del_ciclo"."es_reversa" = ("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'traslado_a_activo'))))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."labores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"parcela_id" uuid,
	"fecha" date NOT NULL,
	"tipo_de_labor_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"jornales" numeric(8, 2) NOT NULL,
	"tarifa" numeric(14, 2),
	"costo_de_jornales" numeric(14, 2) NOT NULL,
	"bonificacion_diaria" numeric(14, 2) DEFAULT '0' NOT NULL,
	"jornales_con_igss" numeric(8, 2) DEFAULT '0' NOT NULL,
	"factor_de_prestaciones" numeric(5, 2) DEFAULT '0' NOT NULL,
	"factor_de_cuotas_patronales" numeric(5, 2) DEFAULT '0' NOT NULL,
	"prestaciones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cuotas_patronales" numeric(14, 2) DEFAULT '0' NOT NULL,
	"carga_laboral" numeric(14, 2) DEFAULT '0' NOT NULL,
	"activo_fijo_id" uuid,
	"horas_de_maquina" numeric(8, 2),
	"area_trabajada_m_2" numeric(14, 2),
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
	CONSTRAINT "labores_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "labores_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "labores_estado_valido" CHECK ("cultivos"."labores"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "labores_numero_valido" CHECK ("cultivos"."labores"."numero" > 0),
	CONSTRAINT "labores_jornales_en_medios" CHECK ("cultivos"."labores"."jornales" >= 0 and "cultivos"."labores"."jornales" * 2 = trunc("cultivos"."labores"."jornales" * 2)),
	CONSTRAINT "labores_tarifa_de_jornales" CHECK (("cultivos"."labores"."jornales" > 0) = ("cultivos"."labores"."tarifa" is not null) and ("cultivos"."labores"."tarifa" is null or "cultivos"."labores"."tarifa" >= 0)),
	CONSTRAINT "labores_costo_calculado" CHECK ("cultivos"."labores"."costo_de_jornales" = round("cultivos"."labores"."jornales" * coalesce("cultivos"."labores"."tarifa", 0), 2)),
	CONSTRAINT "labores_bonificacion_valida" CHECK ("cultivos"."labores"."bonificacion_diaria" >= 0 and "cultivos"."labores"."bonificacion_diaria" <= coalesce("cultivos"."labores"."tarifa", 0)),
	CONSTRAINT "labores_jornales_con_igss_validos" CHECK ("cultivos"."labores"."jornales_con_igss" between 0 and "cultivos"."labores"."jornales" and "cultivos"."labores"."jornales_con_igss" * 2 = trunc("cultivos"."labores"."jornales_con_igss" * 2)),
	CONSTRAINT "labores_factores_validos" CHECK ("cultivos"."labores"."factor_de_prestaciones" between 0 and 100 and "cultivos"."labores"."factor_de_cuotas_patronales" between 0 and 100),
	CONSTRAINT "labores_carga_calculada" CHECK ("cultivos"."labores"."prestaciones" >= 0 and "cultivos"."labores"."cuotas_patronales" >= 0 and "cultivos"."labores"."carga_laboral" = "cultivos"."labores"."prestaciones" + "cultivos"."labores"."cuotas_patronales"),
	CONSTRAINT "labores_maquina_completa" CHECK (("cultivos"."labores"."activo_fijo_id" is null) = ("cultivos"."labores"."horas_de_maquina" is null) and ("cultivos"."labores"."horas_de_maquina" is null or "cultivos"."labores"."horas_de_maquina" > 0)),
	CONSTRAINT "labores_area_valida" CHECK ("cultivos"."labores"."area_trabajada_m_2" is null or "cultivos"."labores"."area_trabajada_m_2" > 0),
	CONSTRAINT "labores_observaciones_validas" CHECK (("cultivos"."labores"."observaciones" is null or (char_length("cultivos"."labores"."observaciones") between 1 and 300 and "cultivos"."labores"."observaciones" = btrim("cultivos"."labores"."observaciones")))),
	CONSTRAINT "labores_anulacion_completa" CHECK (("cultivos"."labores"."estado" = 'anulada') = ("cultivos"."labores"."anulado_en" is not null) and ("cultivos"."labores"."anulado_en" is not null) = ("cultivos"."labores"."anulado_por" is not null) and ("cultivos"."labores"."anulado_por" is not null) = ("cultivos"."labores"."motivo_de_anulacion" is not null)),
	CONSTRAINT "labores_motivo_de_anulacion_rango" CHECK ("cultivos"."labores"."motivo_de_anulacion" is null or char_length("cultivos"."labores"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "labores_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."labores"."estado" = 'anulada') = ("cultivos"."labores"."fecha_de_anulacion" is not null)),
	CONSTRAINT "labores_fecha_de_anulacion_valida" CHECK ("cultivos"."labores"."fecha_de_anulacion" is null or "cultivos"."labores"."fecha_de_anulacion" >= "cultivos"."labores"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."trabajadores_de_labor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"labor_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"jornalero_id" uuid,
	"nombre" text NOT NULL,
	"dpi" text,
	"jornales" numeric(8, 2) NOT NULL,
	"afiliado_igss" boolean DEFAULT false NOT NULL,
	"factor_aplicado" numeric(5, 2) DEFAULT '0' NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"prestaciones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cuotas_patronales" numeric(14, 2) DEFAULT '0' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "trabajadores_de_labor_jornales_validos" CHECK ("cultivos"."trabajadores_de_labor"."jornales" > 0 and "cultivos"."trabajadores_de_labor"."jornales" * 2 = trunc("cultivos"."trabajadores_de_labor"."jornales" * 2)),
	CONSTRAINT "trabajadores_de_labor_nombre_valido" CHECK (char_length("cultivos"."trabajadores_de_labor"."nombre") between 1 and 120 and "cultivos"."trabajadores_de_labor"."nombre" = btrim("cultivos"."trabajadores_de_labor"."nombre")),
	CONSTRAINT "trabajadores_de_labor_dpi_valido" CHECK ("cultivos"."trabajadores_de_labor"."dpi" is null or "cultivos"."trabajadores_de_labor"."dpi" ~ '^[0-9]{13}$'),
	CONSTRAINT "trabajadores_de_labor_factor_valido" CHECK ("cultivos"."trabajadores_de_labor"."factor_aplicado" between 0 and 200)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_parcela_del_ciclo_fk" FOREIGN KEY ("ciclo_id","parcela_id","empresa_id") REFERENCES "cultivos"."parcelas_de_ciclos"("ciclo_id","parcela_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_tipo_de_labor_fk" FOREIGN KEY ("tipo_de_labor_id","empresa_id") REFERENCES "cultivos"."tipos_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_activo_fijo_fk" FOREIGN KEY ("activo_fijo_id","empresa_id") REFERENCES "activos_fijos"."activos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_labor_fk" FOREIGN KEY ("labor_id","empresa_id","localidad_id") REFERENCES "cultivos"."labores"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_jornalero_fk" FOREIGN KEY ("jornalero_id","empresa_id") REFERENCES "cultivos"."jornaleros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "costos_del_ciclo_ciclo_fecha_idx" ON "cultivos"."costos_del_ciclo" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "costos_del_ciclo_empresa_fecha_idx" ON "cultivos"."costos_del_ciclo" USING btree ("empresa_id","localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "costos_del_ciclo_parcela_idx" ON "cultivos"."costos_del_ciclo" USING btree ("parcela_id") WHERE "cultivos"."costos_del_ciclo"."parcela_id" is not null;--> statement-breakpoint
CREATE INDEX "labores_ciclo_fecha_idx" ON "cultivos"."labores" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "labores_empresa_fecha_idx" ON "cultivos"."labores" USING btree ("empresa_id","localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "labores_tipo_de_labor_idx" ON "cultivos"."labores" USING btree ("tipo_de_labor_id");--> statement-breakpoint
CREATE INDEX "labores_rubro_idx" ON "cultivos"."labores" USING btree ("rubro_id");--> statement-breakpoint
CREATE INDEX "trabajadores_de_labor_labor_idx" ON "cultivos"."trabajadores_de_labor" USING btree ("labor_id");--> statement-breakpoint
CREATE INDEX "trabajadores_de_labor_jornalero_idx" ON "cultivos"."trabajadores_de_labor" USING btree ("jornalero_id") WHERE "cultivos"."trabajadores_de_labor"."jornalero_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."costos_del_ciclo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."costos_del_ciclo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."labores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."labores" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."trabajadores_de_labor" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."trabajadores_de_labor" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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