CREATE TABLE "planilla"."conceptos_base" (
	"empresa_id" uuid NOT NULL,
	"concepto_id" uuid NOT NULL,
	"concepto_base_id" uuid NOT NULL,
	CONSTRAINT "conceptos_base_pk" PRIMARY KEY("concepto_id","concepto_base_id"),
	CONSTRAINT "conceptos_base_distintos" CHECK ("planilla"."conceptos_base"."concepto_id" <> "planilla"."conceptos_base"."concepto_base_id")
);
--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_base" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."conceptos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"nombre_en_recibo" text,
	"tipo" text NOT NULL,
	"naturaleza" text NOT NULL,
	"clave_de_sistema" text,
	"forma_de_calculo" text NOT NULL,
	"referencia_de_productividad" text,
	"usa_afiliacion" boolean DEFAULT false NOT NULL,
	"valor" numeric(14, 4),
	"proporcional" boolean DEFAULT true NOT NULL,
	"base_de_porcentaje" text,
	"unidad" text,
	"formula" jsonb,
	"formula_texto" text,
	"afecta_seguridad_social" boolean NOT NULL,
	"afecta_isr" boolean NOT NULL,
	"afecta_indemnizacion" boolean NOT NULL,
	"afecta_aguinaldo_bono14" boolean NOT NULL,
	"afecta_vacaciones" boolean NOT NULL,
	"cuenta_para_minimo" boolean NOT NULL,
	"afectaciones_ajustadas" boolean DEFAULT false NOT NULL,
	"motivo_de_ajuste" text,
	"orden_en_recibo" smallint NOT NULL,
	"imprimir" boolean DEFAULT true NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conceptos_de_planilla_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "conceptos_de_planilla_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conceptos_de_planilla_codigo_valido" CHECK ("planilla"."conceptos"."codigo" ~ '^[A-Z0-9_]{1,16}$'),
	CONSTRAINT "conceptos_de_planilla_nombre_valido" CHECK (char_length(trim("planilla"."conceptos"."nombre")) between 1 and 80),
	CONSTRAINT "conceptos_de_planilla_nombre_en_recibo_valido" CHECK ("planilla"."conceptos"."nombre_en_recibo" is null or char_length("planilla"."conceptos"."nombre_en_recibo") between 1 and 40),
	CONSTRAINT "conceptos_de_planilla_tipo_y_naturaleza" CHECK (("planilla"."conceptos"."tipo" = 'ingreso' and "planilla"."conceptos"."naturaleza" in ('salario_ordinario', 'salario_extraordinario', 'comision', 'especie_alimentos_campo', 'ventaja_economica', 'bonificacion_voluntaria', 'bonificacion_incentivo', 'bonificacion_productividad_documentada', 'vacaciones_gozadas', 'vacaciones_compensadas', 'aguinaldo', 'bono_14', 'indemnizacion', 'complemento_de_subsidio', 'reembolso')) or ("planilla"."conceptos"."tipo" = 'descuento' and "planilla"."conceptos"."naturaleza" in ('igss_laboral', 'isr', 'embargo_alimentos', 'embargo_judicial', 'anticipo', 'prestamo_de_tercero', 'cuota_sindical', 'otro_descuento_voluntario', 'ajuste_de_neto')) or ("planilla"."conceptos"."tipo" = 'aporte_patronal' and "planilla"."conceptos"."naturaleza" in ('igss_patronal', 'irtra', 'intecap')) or ("planilla"."conceptos"."tipo" = 'provision' and "planilla"."conceptos"."naturaleza" in ('provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones', 'provision_indemnizacion'))),
	CONSTRAINT "conceptos_de_planilla_forma_valida" CHECK ("planilla"."conceptos"."forma_de_calculo" in ('monto_fijo', 'monto_mensual', 'por_dia', 'por_hora', 'por_unidad', 'porcentaje', 'formula', 'sistema')),
	CONSTRAINT "conceptos_de_planilla_sistema_con_clave" CHECK ("planilla"."conceptos"."forma_de_calculo" <> 'sistema' or "planilla"."conceptos"."clave_de_sistema" is not null),
	CONSTRAINT "conceptos_de_planilla_referencia_de_productividad" CHECK (("planilla"."conceptos"."naturaleza" = 'bonificacion_productividad_documentada') = ("planilla"."conceptos"."referencia_de_productividad" is not null)),
	CONSTRAINT "conceptos_de_planilla_referencia_valida" CHECK ("planilla"."conceptos"."referencia_de_productividad" is null or char_length("planilla"."conceptos"."referencia_de_productividad") between 10 and 300),
	CONSTRAINT "conceptos_de_planilla_valor_valido" CHECK ("planilla"."conceptos"."valor" is null or "planilla"."conceptos"."valor" >= 0),
	CONSTRAINT "conceptos_de_planilla_base_de_porcentaje" CHECK (("planilla"."conceptos"."forma_de_calculo" = 'porcentaje') = ("planilla"."conceptos"."base_de_porcentaje" is not null) and ("planilla"."conceptos"."base_de_porcentaje" is null or "planilla"."conceptos"."base_de_porcentaje" in ('seguridad_social', 'isr', 'ordinario', 'devengado', 'conceptos'))),
	CONSTRAINT "conceptos_de_planilla_unidad" CHECK (("planilla"."conceptos"."forma_de_calculo" = 'por_unidad') = ("planilla"."conceptos"."unidad" is not null)),
	CONSTRAINT "conceptos_de_planilla_unidad_valida" CHECK ("planilla"."conceptos"."unidad" is null or char_length("planilla"."conceptos"."unidad") between 1 and 30),
	CONSTRAINT "conceptos_de_planilla_formula" CHECK (("planilla"."conceptos"."forma_de_calculo" = 'formula') = ("planilla"."conceptos"."formula" is not null) and ("planilla"."conceptos"."formula" is null) = ("planilla"."conceptos"."formula_texto" is null)),
	CONSTRAINT "conceptos_de_planilla_formula_texto_valido" CHECK ("planilla"."conceptos"."formula_texto" is null or char_length("planilla"."conceptos"."formula_texto") between 1 and 300),
	CONSTRAINT "conceptos_de_planilla_orden_valido" CHECK ("planilla"."conceptos"."orden_en_recibo" between 0 and 32000),
	CONSTRAINT "conceptos_de_planilla_motivo_valido" CHECK ("planilla"."conceptos"."motivo_de_ajuste" is null or char_length("planilla"."conceptos"."motivo_de_ajuste") between 10 and 300),
	CONSTRAINT "conceptos_de_planilla_ajuste_con_motivo" CHECK ("planilla"."conceptos"."afectaciones_ajustadas" = ("planilla"."conceptos"."motivo_de_ajuste" is not null)),
	CONSTRAINT "conceptos_de_planilla_sistema_sin_ajuste" CHECK (not ("planilla"."conceptos"."afectaciones_ajustadas" and "planilla"."conceptos"."clave_de_sistema" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."conceptos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."datos_patronales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"estado_de_inscripcion" text DEFAULT 'no_inscrita' NOT NULL,
	"fecha_de_tramite" date,
	"numero_patronal" text,
	"fecha_de_inscripcion" date,
	"aplica_intecap" boolean DEFAULT true NOT NULL,
	"motivo_sin_intecap" text,
	"actividad_predeterminada" text DEFAULT 'no_agricola' NOT NULL,
	"libro_de_salarios_autorizacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "datos_patronales_empresa_unica" UNIQUE("empresa_id"),
	CONSTRAINT "datos_patronales_estado_valido" CHECK ("planilla"."datos_patronales"."estado_de_inscripcion" in ('inscrita', 'en_tramite', 'no_inscrita')),
	CONSTRAINT "datos_patronales_fecha_de_tramite" CHECK (("planilla"."datos_patronales"."estado_de_inscripcion" <> 'en_tramite' or "planilla"."datos_patronales"."fecha_de_tramite" is not null) and ("planilla"."datos_patronales"."estado_de_inscripcion" <> 'no_inscrita' or "planilla"."datos_patronales"."fecha_de_tramite" is null)),
	CONSTRAINT "datos_patronales_numero_valido" CHECK ("planilla"."datos_patronales"."numero_patronal" is null or "planilla"."datos_patronales"."numero_patronal" ~ '^[0-9]{1,12}$'),
	CONSTRAINT "datos_patronales_inscrita_completa" CHECK ("planilla"."datos_patronales"."estado_de_inscripcion" <> 'inscrita' or ("planilla"."datos_patronales"."numero_patronal" is not null and "planilla"."datos_patronales"."fecha_de_inscripcion" is not null)),
	CONSTRAINT "datos_patronales_motivo_sin_intecap" CHECK ("planilla"."datos_patronales"."aplica_intecap" or "planilla"."datos_patronales"."motivo_sin_intecap" is not null),
	CONSTRAINT "datos_patronales_motivo_valido" CHECK ("planilla"."datos_patronales"."motivo_sin_intecap" is null or char_length("planilla"."datos_patronales"."motivo_sin_intecap") between 10 and 300),
	CONSTRAINT "datos_patronales_actividad_valida" CHECK ("planilla"."datos_patronales"."actividad_predeterminada" in ('agricola', 'no_agricola', 'exportadora_maquila')),
	CONSTRAINT "datos_patronales_libro_valido" CHECK ("planilla"."datos_patronales"."libro_de_salarios_autorizacion" is null or char_length("planilla"."datos_patronales"."libro_de_salarios_autorizacion") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "planilla"."datos_patronales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."fiestas_locales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"repeticion" text NOT NULL,
	"mes" smallint,
	"dia" smallint,
	"fecha" date,
	"medio_dia" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "fiestas_locales_nombre_valido" CHECK (char_length(trim("planilla"."fiestas_locales"."nombre")) between 1 and 80),
	CONSTRAINT "fiestas_locales_repeticion_valida" CHECK ("planilla"."fiestas_locales"."repeticion" in ('anual', 'unica')),
	CONSTRAINT "fiestas_locales_dia_del_anio" CHECK (("planilla"."fiestas_locales"."repeticion" = 'anual') = ("planilla"."fiestas_locales"."mes" is not null and "planilla"."fiestas_locales"."dia" is not null)),
	CONSTRAINT "fiestas_locales_mes_y_dia_validos" CHECK ("planilla"."fiestas_locales"."mes" between 1 and 12 and "planilla"."fiestas_locales"."dia" between 1 and 31),
	CONSTRAINT "fiestas_locales_fecha_de_una_vez" CHECK (("planilla"."fiestas_locales"."repeticion" = 'unica') = ("planilla"."fiestas_locales"."fecha" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."fiestas_locales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_base" ADD CONSTRAINT "conceptos_base_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_base" ADD CONSTRAINT "conceptos_base_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_base" ADD CONSTRAINT "conceptos_base_base_fk" FOREIGN KEY ("concepto_base_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos" ADD CONSTRAINT "conceptos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."datos_patronales" ADD CONSTRAINT "datos_patronales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."fiestas_locales" ADD CONSTRAINT "fiestas_locales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."fiestas_locales" ADD CONSTRAINT "fiestas_locales_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conceptos_base_base_idx" ON "planilla"."conceptos_base" USING btree ("concepto_base_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conceptos_de_planilla_nombre_unico" ON "planilla"."conceptos" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "conceptos_de_planilla_clave_unica" ON "planilla"."conceptos" USING btree ("empresa_id","clave_de_sistema") WHERE "planilla"."conceptos"."clave_de_sistema" is not null;--> statement-breakpoint
CREATE INDEX "conceptos_de_planilla_orden_idx" ON "planilla"."conceptos" USING btree ("empresa_id","orden_en_recibo");--> statement-breakpoint
CREATE INDEX "fiestas_locales_localidad_idx" ON "planilla"."fiestas_locales" USING btree ("empresa_id","localidad_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fiestas_locales_anual_unica" ON "planilla"."fiestas_locales" USING btree ("empresa_id","localidad_id") WHERE "planilla"."fiestas_locales"."repeticion" = 'anual' and "planilla"."fiestas_locales"."activo";--> statement-breakpoint
CREATE UNIQUE INDEX "fiestas_locales_fecha_unica" ON "planilla"."fiestas_locales" USING btree ("empresa_id","localidad_id","fecha") WHERE "planilla"."fiestas_locales"."repeticion" = 'unica';--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."conceptos_base" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."conceptos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."datos_patronales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."fiestas_locales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."fiestas_locales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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