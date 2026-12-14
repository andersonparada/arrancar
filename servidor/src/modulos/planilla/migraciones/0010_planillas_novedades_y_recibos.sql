CREATE TABLE "planilla"."costos_de_recibo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"destino" text NOT NULL,
	"localidad_de_destino_id" uuid NOT NULL,
	"departamento_id" uuid,
	"modulo_de_rubro" text,
	"labor_id" uuid,
	"jornales" numeric(8, 2),
	"salarial" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cargas" numeric(14, 2) DEFAULT '0' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "costos_de_recibo_destino_valido" CHECK ("planilla"."costos_de_recibo"."destino" in ('administracion', 'ventas', 'produccion')),
	CONSTRAINT "costos_de_recibo_rubro_valido" CHECK ("planilla"."costos_de_recibo"."modulo_de_rubro" is null or "planilla"."costos_de_recibo"."modulo_de_rubro" in ('cultivos', 'ganaderia')),
	CONSTRAINT "costos_de_recibo_labor_con_cultivos" CHECK ("planilla"."costos_de_recibo"."labor_id" is null or "planilla"."costos_de_recibo"."modulo_de_rubro" = 'cultivos'),
	CONSTRAINT "costos_de_recibo_montos_no_negativos" CHECK ("planilla"."costos_de_recibo"."salarial" >= 0 and "planilla"."costos_de_recibo"."cargas" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."intervinientes_de_planilla" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"planilla_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"papel" text NOT NULL,
	"referencia_id" uuid,
	"localidad_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "intervinientes_unico" UNIQUE NULLS NOT DISTINCT("planilla_id","usuario_id","papel","referencia_id"),
	CONSTRAINT "intervinientes_papel_valido" CHECK ("planilla"."intervinientes_de_planilla"."papel" in ('novedad', 'ajuste', 'calculo', 'trabajadores', 'alta_de_trabajador', 'cambio_de_cuenta', 'cambio_de_salario', 'novedad_de_monto', 'reparto_de_cuadrilla'))
);
--> statement-breakpoint
ALTER TABLE "planilla"."intervinientes_de_planilla" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."lineas_de_recibo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"concepto_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"naturaleza" text NOT NULL,
	"afecta_seguridad_social" boolean NOT NULL,
	"afecta_isr" boolean NOT NULL,
	"afecta_indemnizacion" boolean NOT NULL,
	"afecta_aguinaldo_bono14" boolean NOT NULL,
	"afecta_vacaciones" boolean NOT NULL,
	"cuenta_para_minimo" boolean NOT NULL,
	"cantidad" numeric(10, 2),
	"valor" numeric(14, 4),
	"base" numeric(14, 2),
	"monto" numeric(14, 2) NOT NULL,
	"origen" text NOT NULL,
	"novedad_id" uuid,
	"descuento_programado_id" uuid,
	"parametro_id" uuid,
	"motivo_de_ajuste" text,
	"pendiente_no_descontado" numeric(14, 2) DEFAULT '0' NOT NULL,
	"semana_desde" date,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_recibo_origen_valido" CHECK ("planilla"."lineas_de_recibo"."origen" in ('condicion', 'novedad', 'descuento_programado', 'sistema', 'ajuste_manual')),
	CONSTRAINT "lineas_de_recibo_monto_no_negativo" CHECK ("planilla"."lineas_de_recibo"."monto" >= 0),
	CONSTRAINT "lineas_de_recibo_ajuste_con_motivo" CHECK (("planilla"."lineas_de_recibo"."origen" = 'ajuste_manual') = ("planilla"."lineas_de_recibo"."motivo_de_ajuste" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."novedades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"clase" text NOT NULL,
	"motivo_de_ausencia" text,
	"concepto_id" uuid,
	"cantidad" numeric(10, 2),
	"monto" numeric(14, 2),
	"origen" text DEFAULT 'manual' NOT NULL,
	"modulo_de_origen" text,
	"documento_de_origen_id" uuid,
	"planilla_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "novedades_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "novedades_clase_valida" CHECK ("planilla"."novedades"."clase" in ('ausencia', 'dias', 'horas', 'unidades', 'monto')),
	CONSTRAINT "novedades_origen_valido" CHECK ("planilla"."novedades"."origen" in ('manual', 'cultivos', 'ganaderia')),
	CONSTRAINT "novedades_estado_valido" CHECK ("planilla"."novedades"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "novedades_motivo_valido" CHECK (("planilla"."novedades"."clase" = 'ausencia') = ("planilla"."novedades"."motivo_de_ausencia" is not null) and ("planilla"."novedades"."motivo_de_ausencia" is null or "planilla"."novedades"."motivo_de_ausencia" in ('injustificada', 'permiso_sin_goce', 'suspension_igss', 'suspension_sin_cobertura_igss', 'permiso_con_goce'))),
	CONSTRAINT "novedades_concepto_segun_clase" CHECK (("planilla"."novedades"."clase" = 'ausencia') = ("planilla"."novedades"."concepto_id" is null)),
	CONSTRAINT "novedades_cantidad_o_monto" CHECK (("planilla"."novedades"."clase" = 'monto' and "planilla"."novedades"."monto" is not null and "planilla"."novedades"."monto" > 0 and "planilla"."novedades"."cantidad" is null) or ("planilla"."novedades"."clase" <> 'monto' and "planilla"."novedades"."cantidad" is not null and "planilla"."novedades"."cantidad" > 0 and "planilla"."novedades"."monto" is null)),
	CONSTRAINT "novedades_origen_completo" CHECK (("planilla"."novedades"."modulo_de_origen" is null) = ("planilla"."novedades"."documento_de_origen_id" is null) and (("planilla"."novedades"."origen" = 'manual') = ("planilla"."novedades"."modulo_de_origen" is null)))
);
--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."planillas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio" smallint NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"complementa_a" uuid,
	"desde" date NOT NULL,
	"hasta" date NOT NULL,
	"fecha_de_pago" date NOT NULL,
	"fecha_de_devengo" date NOT NULL,
	"mes_de_seguridad_social" date NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"calculada_por" uuid,
	"calculada_en" timestamp with time zone,
	"aprobada_por" uuid,
	"aprobada_en" timestamp with time zone,
	"motivo_bajo_minimo" text,
	"motivo_sin_documento" text,
	"aprobada_por_la_misma_persona" boolean DEFAULT false NOT NULL,
	"anulada_por" uuid,
	"anulada_en" timestamp with time zone,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"total_devengado" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_descuentos" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_neto" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_aportes" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_provisiones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"localidad_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "planillas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "planillas_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "planillas_tipo_valido" CHECK ("planilla"."planillas"."tipo" in ('ordinaria', 'complementaria', 'aguinaldo', 'bono_14', 'finiquito', 'vacaciones')),
	CONSTRAINT "planillas_estado_valido" CHECK ("planilla"."planillas"."estado" in ('borrador', 'calculada', 'aprobada', 'pagada', 'anulada')),
	CONSTRAINT "planillas_complementa_a" CHECK (("planilla"."planillas"."tipo" = 'complementaria') = ("planilla"."planillas"."complementa_a" is not null)),
	CONSTRAINT "planillas_periodo_valido" CHECK ("planilla"."planillas"."hasta" >= "planilla"."planillas"."desde" and "planilla"."planillas"."hasta" - "planilla"."planillas"."desde" <= 30),
	CONSTRAINT "planillas_mes_primer_dia" CHECK (extract(day from "planilla"."planillas"."mes_de_seguridad_social") = 1),
	CONSTRAINT "planillas_totales_no_negativos" CHECK ("planilla"."planillas"."total_devengado" >= 0 and "planilla"."planillas"."total_descuentos" >= 0 and "planilla"."planillas"."total_neto" >= 0 and "planilla"."planillas"."total_aportes" >= 0 and "planilla"."planillas"."total_provisiones" >= 0),
	CONSTRAINT "planillas_motivos_validos" CHECK (("planilla"."planillas"."motivo_sin_documento" is null or char_length("planilla"."planillas"."motivo_sin_documento") between 10 and 300) and ("planilla"."planillas"."motivo_bajo_minimo" is null or char_length("planilla"."planillas"."motivo_bajo_minimo") between 10 and 300)),
	CONSTRAINT "planillas_misma_persona" CHECK ("planilla"."planillas"."aprobada_por" is null or "planilla"."planillas"."aprobada_por" <> "planilla"."planillas"."calculada_por" or "planilla"."planillas"."aprobada_por_la_misma_persona"),
	CONSTRAINT "planillas_anulacion_completa" CHECK (("planilla"."planillas"."anulada_por" is null) = ("planilla"."planillas"."anulada_en" is null) and ("planilla"."planillas"."anulada_por" is null) = ("planilla"."planillas"."fecha_de_anulacion" is null) and ("planilla"."planillas"."anulada_por" is null) = ("planilla"."planillas"."motivo_de_anulacion" is null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."recibos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"planilla_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio" smallint NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"relacion_id" uuid NOT NULL,
	"condicion_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"departamento_id" uuid,
	"periodo_desde" date NOT NULL,
	"periodo_hasta" date NOT NULL,
	"tipo_de_planilla" text NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"afiliado_igss" boolean NOT NULL,
	"cotiza_igss" boolean NOT NULL,
	"sin_documento" boolean DEFAULT false NOT NULL,
	"dias_pagados" numeric(5, 2) DEFAULT '0' NOT NULL,
	"dias_laborados" numeric(5, 2) DEFAULT '0' NOT NULL,
	"base_seguridad_social" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base_isr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base_ordinaria" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base_indemnizacion" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base_vacaciones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"devengado" numeric(14, 2) DEFAULT '0' NOT NULL,
	"descuentos" numeric(14, 2) DEFAULT '0' NOT NULL,
	"neto" numeric(14, 2) DEFAULT '0' NOT NULL,
	"aportes" numeric(14, 2) DEFAULT '0' NOT NULL,
	"provisiones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"avisos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"estado_de_pago" text DEFAULT 'pendiente' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recibos_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "recibos_alcance_unico" UNIQUE("id","localidad_id","grupo_de_pago_id","empresa_id"),
	CONSTRAINT "recibos_neto_valido" CHECK ("planilla"."recibos"."neto" = "planilla"."recibos"."devengado" - "planilla"."recibos"."descuentos" and "planilla"."recibos"."neto" >= 0),
	CONSTRAINT "recibos_cotiza_si_esta_afiliado" CHECK (not "planilla"."recibos"."cotiza_igss" or "planilla"."recibos"."afiliado_igss"),
	CONSTRAINT "recibos_dias_validos" CHECK ("planilla"."recibos"."dias_pagados" >= 0 and "planilla"."recibos"."dias_laborados" >= 0),
	CONSTRAINT "recibos_periodo_valido" CHECK ("planilla"."recibos"."periodo_hasta" >= "planilla"."recibos"."periodo_desde"),
	CONSTRAINT "recibos_estado_de_pago_valido" CHECK ("planilla"."recibos"."estado_de_pago" in ('pendiente', 'pagado', 'sin_pago')),
	CONSTRAINT "recibos_tipo_de_planilla_valido" CHECK ("planilla"."recibos"."tipo_de_planilla" in ('ordinaria', 'complementaria', 'aguinaldo', 'bono_14', 'finiquito', 'vacaciones'))
);
--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD CONSTRAINT "costos_de_recibo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD CONSTRAINT "costos_de_recibo_recibo_fk" FOREIGN KEY ("recibo_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."recibos"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD CONSTRAINT "costos_de_recibo_destino_fk" FOREIGN KEY ("localidad_de_destino_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD CONSTRAINT "costos_de_recibo_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."intervinientes_de_planilla" ADD CONSTRAINT "intervinientes_de_planilla_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."intervinientes_de_planilla" ADD CONSTRAINT "intervinientes_de_planilla_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."intervinientes_de_planilla" ADD CONSTRAINT "intervinientes_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_parametro_id_parametros_legales_id_fk" FOREIGN KEY ("parametro_id") REFERENCES "planilla"."parametros_legales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_recibo_fk" FOREIGN KEY ("recibo_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."recibos"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_novedad_fk" FOREIGN KEY ("novedad_id","empresa_id") REFERENCES "planilla"."novedades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_calculada_por_usuarios_id_fk" FOREIGN KEY ("calculada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_aprobada_por_usuarios_id_fk" FOREIGN KEY ("aprobada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_anulada_por_usuarios_id_fk" FOREIGN KEY ("anulada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_complementa_a_fk" FOREIGN KEY ("complementa_a","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_condicion_fk" FOREIGN KEY ("condicion_id","empresa_id") REFERENCES "planilla"."condiciones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "costos_de_recibo_recibo_idx" ON "planilla"."costos_de_recibo" USING btree ("recibo_id","localidad_id","grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "costos_de_recibo_labor_idx" ON "planilla"."costos_de_recibo" USING btree ("labor_id") WHERE "planilla"."costos_de_recibo"."labor_id" is not null;--> statement-breakpoint
CREATE INDEX "intervinientes_usuario_idx" ON "planilla"."intervinientes_de_planilla" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "lineas_de_recibo_recibo_idx" ON "planilla"."lineas_de_recibo" USING btree ("recibo_id","localidad_id","grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "lineas_de_recibo_descuento_idx" ON "planilla"."lineas_de_recibo" USING btree ("descuento_programado_id") WHERE "planilla"."lineas_de_recibo"."descuento_programado_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_recibo_novedad_idx" ON "planilla"."lineas_de_recibo" USING btree ("novedad_id") WHERE "planilla"."lineas_de_recibo"."novedad_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_recibo_concepto_idx" ON "planilla"."lineas_de_recibo" USING btree ("concepto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "novedades_origen_unico" ON "planilla"."novedades" USING btree ("empresa_id","modulo_de_origen","documento_de_origen_id","trabajador_id","concepto_id") WHERE "planilla"."novedades"."estado" = 'vigente' and "planilla"."novedades"."documento_de_origen_id" is not null;--> statement-breakpoint
CREATE INDEX "novedades_trabajador_idx" ON "planilla"."novedades" USING btree ("trabajador_id","fecha");--> statement-breakpoint
CREATE INDEX "novedades_grupo_idx" ON "planilla"."novedades" USING btree ("grupo_de_pago_id","fecha");--> statement-breakpoint
CREATE INDEX "novedades_planilla_idx" ON "planilla"."novedades" USING btree ("planilla_id") WHERE "planilla"."novedades"."planilla_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "planillas_ordinaria_por_periodo" ON "planilla"."planillas" USING btree ("empresa_id","grupo_de_pago_id","desde") WHERE "planilla"."planillas"."tipo" = 'ordinaria' and "planilla"."planillas"."estado" <> 'anulada';--> statement-breakpoint
CREATE INDEX "planillas_grupo_idx" ON "planilla"."planillas" USING btree ("grupo_de_pago_id","desde");--> statement-breakpoint
CREATE INDEX "planillas_mes_idx" ON "planilla"."planillas" USING btree ("mes_de_seguridad_social");--> statement-breakpoint
CREATE INDEX "recibos_planilla_idx" ON "planilla"."recibos" USING btree ("planilla_id");--> statement-breakpoint
CREATE INDEX "recibos_trabajador_idx" ON "planilla"."recibos" USING btree ("trabajador_id");--> statement-breakpoint
CREATE INDEX "recibos_condicion_idx" ON "planilla"."recibos" USING btree ("condicion_id");--> statement-breakpoint
CREATE INDEX "recibos_sin_documento_idx" ON "planilla"."recibos" USING btree ("trabajador_id") WHERE "planilla"."recibos"."sin_documento";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."costos_de_recibo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."costos_de_recibo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."costos_de_recibo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."intervinientes_de_planilla" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."intervinientes_de_planilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."lineas_de_recibo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."lineas_de_recibo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."lineas_de_recibo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."novedades" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."novedades" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."novedades" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."planillas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."planillas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."planillas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."recibos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."recibos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."recibos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));