CREATE TABLE "planilla"."asistencias_del_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"dia_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"situacion" text NOT NULL,
	"parte" numeric(5, 4) NOT NULL,
	"causa_del_dia_incompleto" text,
	"horas" numeric(5, 2),
	"horas_extra" numeric(5, 2),
	"sin_trabajo_asignado" boolean DEFAULT false NOT NULL,
	"con_sueldo" boolean NOT NULL,
	"alta_en_el_dia" boolean DEFAULT false NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "asistencias_del_dia_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "asistencias_del_dia_persona_del_dia_unico" UNIQUE("id","dia_id","trabajador_id","empresa_id"),
	CONSTRAINT "asistencias_del_dia_persona_de_la_novedad_unico" UNIQUE("id","trabajador_id","empresa_id"),
	CONSTRAINT "asistencias_del_dia_situacion_valida" CHECK ("planilla"."asistencias_del_dia"."situacion" in ('presente', 'falto', 'permiso', 'no_le_tocaba')),
	CONSTRAINT "asistencias_del_dia_parte_valida" CHECK (("planilla"."asistencias_del_dia"."situacion" = 'presente') = ("planilla"."asistencias_del_dia"."parte" > 0) and "planilla"."asistencias_del_dia"."parte" >= 0 and "planilla"."asistencias_del_dia"."parte" <= 1),
	CONSTRAINT "asistencias_del_dia_causa_valida" CHECK (("planilla"."asistencias_del_dia"."situacion" = 'presente' and "planilla"."asistencias_del_dia"."parte" < 1) = ("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is not null) and ("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is null or "planilla"."asistencias_del_dia"."causa_del_dia_incompleto" in ('acordado', 'lluvia', 'empresa'))),
	CONSTRAINT "asistencias_del_dia_horas_validas" CHECK (("planilla"."asistencias_del_dia"."horas" is null or ("planilla"."asistencias_del_dia"."horas" > 0 and "planilla"."asistencias_del_dia"."horas" <= 24 and "planilla"."asistencias_del_dia"."situacion" = 'presente')) and ("planilla"."asistencias_del_dia"."horas_extra" is null or ("planilla"."asistencias_del_dia"."horas_extra" > 0 and "planilla"."asistencias_del_dia"."horas_extra" <= 24 and "planilla"."asistencias_del_dia"."situacion" = 'presente'))),
	CONSTRAINT "asistencias_del_dia_sin_trabajo_valido" CHECK (not "planilla"."asistencias_del_dia"."sin_trabajo_asignado" or ("planilla"."asistencias_del_dia"."situacion" = 'presente' and "planilla"."asistencias_del_dia"."parte" = 1))
);
--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."dias_de_cuadrilla" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuadrilla_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"nadie_trabajo" boolean DEFAULT false NOT NULL,
	"sin_cambios_de_asistencia" boolean DEFAULT false NOT NULL,
	"observaciones" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "dias_de_cuadrilla_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "dias_de_cuadrilla_alcance_unico" UNIQUE("id","empresa_id","localidad_id","grupo_de_pago_id"),
	CONSTRAINT "dias_de_cuadrilla_version_valida" CHECK ("planilla"."dias_de_cuadrilla"."version" >= 1),
	CONSTRAINT "dias_de_cuadrilla_observaciones_validas" CHECK (("planilla"."dias_de_cuadrilla"."observaciones" is null or (char_length("planilla"."dias_de_cuadrilla"."observaciones") between 1 and 300 and "planilla"."dias_de_cuadrilla"."observaciones" = btrim("planilla"."dias_de_cuadrilla"."observaciones")))),
	CONSTRAINT "dias_de_cuadrilla_estado_valido" CHECK ("planilla"."dias_de_cuadrilla"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "dias_de_cuadrilla_anulacion_completa" CHECK (("planilla"."dias_de_cuadrilla"."estado" = 'anulado') = ("planilla"."dias_de_cuadrilla"."anulado_en" is not null) and ("planilla"."dias_de_cuadrilla"."anulado_en" is null) = ("planilla"."dias_de_cuadrilla"."anulado_por" is null) and ("planilla"."dias_de_cuadrilla"."anulado_en" is null) = ("planilla"."dias_de_cuadrilla"."motivo_de_anulacion" is null) and ("planilla"."dias_de_cuadrilla"."motivo_de_anulacion" is null or char_length("planilla"."dias_de_cuadrilla"."motivo_de_anulacion") between 1 and 300))
);
--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."borradores_del_dia" (
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"cuadrilla_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"contenido" jsonb NOT NULL,
	"version_base" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "borradores_del_dia_empresa_id_usuario_id_cuadrilla_id_localidad_id_fecha_pk" PRIMARY KEY("empresa_id","usuario_id","cuadrilla_id","localidad_id","fecha"),
	CONSTRAINT "borradores_del_dia_tamano" CHECK (octet_length("planilla"."borradores_del_dia"."contenido"::text) <= 65536)
);
--> statement-breakpoint
ALTER TABLE "planilla"."borradores_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."revisiones_del_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"dia_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"asistencia_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"causa" text NOT NULL,
	"horas" numeric(5, 2),
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"atencion" text,
	"atendida_en" timestamp with time zone,
	"atendida_por" uuid,
	"motivo" text,
	"novedad_id" uuid,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "revisiones_del_dia_causa_valida" CHECK ("planilla"."revisiones_del_dia"."causa" in ('descanso_o_asueto', 'horas_sobre_el_maximo', 'horas_en_labor_peligrosa', 'horas_extra_con_tareas')),
	CONSTRAINT "revisiones_del_dia_estado_valido" CHECK ("planilla"."revisiones_del_dia"."estado" in ('pendiente', 'atendida') and ("planilla"."revisiones_del_dia"."atencion" is null or "planilla"."revisiones_del_dia"."atencion" in ('pagada_como_extra', 'pagada_aparte'))),
	CONSTRAINT "revisiones_del_dia_atencion_completa" CHECK (("planilla"."revisiones_del_dia"."estado" = 'atendida') = ("planilla"."revisiones_del_dia"."atencion" is not null) and ("planilla"."revisiones_del_dia"."atencion" is null) = ("planilla"."revisiones_del_dia"."atendida_en" is null) and ("planilla"."revisiones_del_dia"."atencion" is null) = ("planilla"."revisiones_del_dia"."atendida_por" is null) and ("planilla"."revisiones_del_dia"."atencion" is null) = ("planilla"."revisiones_del_dia"."motivo" is null) and ("planilla"."revisiones_del_dia"."atencion" is null) = ("planilla"."revisiones_del_dia"."novedad_id" is null) and ("planilla"."revisiones_del_dia"."motivo" is null or char_length("planilla"."revisiones_del_dia"."motivo") between 10 and 300)),
	CONSTRAINT "revisiones_del_dia_atencion_segun_causa" CHECK ("planilla"."revisiones_del_dia"."atencion" is null or "planilla"."revisiones_del_dia"."atencion" = 'pagada_aparte' or "planilla"."revisiones_del_dia"."causa" in ('horas_sobre_el_maximo', 'horas_en_labor_peligrosa'))
);
--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."renglones_del_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"dia_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tarjeta_id" uuid NOT NULL,
	"asistencia_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"parte" numeric(5, 4) NOT NULL,
	"horas" numeric(5, 2),
	"cantidad" numeric(10, 2),
	"forma" text NOT NULL,
	"unidad" text,
	"usa_jornal_de_la_persona" boolean NOT NULL,
	"precio" numeric(14, 4),
	"precio_de_labor_id" uuid,
	"precio_pendiente" boolean DEFAULT false NOT NULL,
	"importe_estimado" numeric(14, 2),
	"complemento_estimado" numeric(14, 2),
	"novedad_id" uuid,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_del_dia_datos_segun_forma" CHECK ("planilla"."renglones_del_dia"."forma" in ('dia', 'hora', 'destajo') and ("planilla"."renglones_del_dia"."forma" = 'hora') = ("planilla"."renglones_del_dia"."horas" is not null) and ("planilla"."renglones_del_dia"."forma" <> 'hora' or "planilla"."renglones_del_dia"."cantidad" is null) and ("planilla"."renglones_del_dia"."horas" is null or ("planilla"."renglones_del_dia"."horas" > 0 and "planilla"."renglones_del_dia"."horas" <= 24)) and ("planilla"."renglones_del_dia"."cantidad" is null or "planilla"."renglones_del_dia"."cantidad" > 0) and ("planilla"."renglones_del_dia"."forma" = 'destajo') = ("planilla"."renglones_del_dia"."unidad" is not null)),
	CONSTRAINT "renglones_del_dia_parte_valida" CHECK ("planilla"."renglones_del_dia"."parte" between 0 and 1),
	CONSTRAINT "renglones_del_dia_precio_o_pendiente" CHECK (not ("planilla"."renglones_del_dia"."precio_pendiente" and "planilla"."renglones_del_dia"."precio" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."tarjetas_del_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"dia_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"forma_de_labor_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"cada_uno_en_lo_suyo" boolean DEFAULT false NOT NULL,
	"modo_de_cantidad" text,
	"total_del_grupo" numeric(12, 2),
	"descripcion" text NOT NULL,
	"modulo_de_rubro" text,
	"lugar" jsonb,
	"texto_del_lugar" text,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "tarjetas_del_dia_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "tarjetas_del_dia_del_dia_unico" UNIQUE("id","dia_id","empresa_id"),
	CONSTRAINT "tarjetas_del_dia_orden_valido" CHECK ("planilla"."tarjetas_del_dia"."orden" between 1 and 30),
	CONSTRAINT "tarjetas_del_dia_cantidad_valida" CHECK (("planilla"."tarjetas_del_dia"."modo_de_cantidad" is null or "planilla"."tarjetas_del_dia"."modo_de_cantidad" in ('por_persona', 'total_del_grupo')) and ("planilla"."tarjetas_del_dia"."total_del_grupo" is null or ("planilla"."tarjetas_del_dia"."modo_de_cantidad" = 'total_del_grupo' and "planilla"."tarjetas_del_dia"."total_del_grupo" > 0)) and not ("planilla"."tarjetas_del_dia"."cada_uno_en_lo_suyo" and "planilla"."tarjetas_del_dia"."modo_de_cantidad" is not distinct from 'total_del_grupo')),
	CONSTRAINT "tarjetas_del_dia_lugar_valido" CHECK (("planilla"."tarjetas_del_dia"."modulo_de_rubro" is null) = ("planilla"."tarjetas_del_dia"."lugar" is null) and ("planilla"."tarjetas_del_dia"."modulo_de_rubro" is null or "planilla"."tarjetas_del_dia"."modulo_de_rubro" = 'cultivos')),
	CONSTRAINT "tarjetas_del_dia_textos_validos" CHECK (char_length("planilla"."tarjetas_del_dia"."descripcion") between 1 and 200 and ("planilla"."tarjetas_del_dia"."texto_del_lugar" is null or (char_length("planilla"."tarjetas_del_dia"."texto_del_lugar") between 1 and 120 and "planilla"."tarjetas_del_dia"."texto_del_lugar" = btrim("planilla"."tarjetas_del_dia"."texto_del_lugar"))))
);
--> statement-breakpoint
ALTER TABLE "planilla"."tarjetas_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_dia_fk" FOREIGN KEY ("dia_id","empresa_id","localidad_id","grupo_de_pago_id") REFERENCES "planilla"."dias_de_cuadrilla"("id","empresa_id","localidad_id","grupo_de_pago_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD CONSTRAINT "dias_de_cuadrilla_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD CONSTRAINT "dias_de_cuadrilla_cuadrilla_fk" FOREIGN KEY ("cuadrilla_id","empresa_id") REFERENCES "planilla"."cuadrillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD CONSTRAINT "dias_de_cuadrilla_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD CONSTRAINT "dias_de_cuadrilla_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."borradores_del_dia" ADD CONSTRAINT "borradores_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_dia_fk" FOREIGN KEY ("dia_id","empresa_id","localidad_id","grupo_de_pago_id") REFERENCES "planilla"."dias_de_cuadrilla"("id","empresa_id","localidad_id","grupo_de_pago_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_asistencia_fk" FOREIGN KEY ("asistencia_id","dia_id","trabajador_id","empresa_id") REFERENCES "planilla"."asistencias_del_dia"("id","dia_id","trabajador_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_novedad_fk" FOREIGN KEY ("novedad_id","empresa_id") REFERENCES "planilla"."novedades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_precio_fk" FOREIGN KEY ("precio_de_labor_id","empresa_id") REFERENCES "planilla"."precios_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_dia_fk" FOREIGN KEY ("dia_id","empresa_id","localidad_id","grupo_de_pago_id") REFERENCES "planilla"."dias_de_cuadrilla"("id","empresa_id","localidad_id","grupo_de_pago_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_tarjeta_fk" FOREIGN KEY ("tarjeta_id","dia_id","empresa_id") REFERENCES "planilla"."tarjetas_del_dia"("id","dia_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_asistencia_fk" FOREIGN KEY ("asistencia_id","dia_id","trabajador_id","empresa_id") REFERENCES "planilla"."asistencias_del_dia"("id","dia_id","trabajador_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_del_dia" ADD CONSTRAINT "renglones_del_dia_novedad_fk" FOREIGN KEY ("novedad_id","empresa_id") REFERENCES "planilla"."novedades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."tarjetas_del_dia" ADD CONSTRAINT "tarjetas_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."tarjetas_del_dia" ADD CONSTRAINT "tarjetas_del_dia_forma_fk" FOREIGN KEY ("forma_de_labor_id","empresa_id") REFERENCES "planilla"."formas_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."tarjetas_del_dia" ADD CONSTRAINT "tarjetas_del_dia_dia_fk" FOREIGN KEY ("dia_id","empresa_id","localidad_id","grupo_de_pago_id") REFERENCES "planilla"."dias_de_cuadrilla"("id","empresa_id","localidad_id","grupo_de_pago_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "asistencias_del_dia_persona_unica" ON "planilla"."asistencias_del_dia" USING btree ("dia_id","trabajador_id") WHERE "planilla"."asistencias_del_dia"."vigente";--> statement-breakpoint
CREATE INDEX "asistencias_del_dia_trabajador_idx" ON "planilla"."asistencias_del_dia" USING btree ("trabajador_id","dia_id") WHERE "planilla"."asistencias_del_dia"."vigente";--> statement-breakpoint
CREATE UNIQUE INDEX "dias_de_cuadrilla_unico" ON "planilla"."dias_de_cuadrilla" USING btree ("cuadrilla_id","localidad_id","fecha") WHERE "planilla"."dias_de_cuadrilla"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "dias_de_cuadrilla_fecha_idx" ON "planilla"."dias_de_cuadrilla" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "dias_de_cuadrilla_grupo_idx" ON "planilla"."dias_de_cuadrilla" USING btree ("grupo_de_pago_id","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "revisiones_del_dia_unica" ON "planilla"."revisiones_del_dia" USING btree ("asistencia_id","causa") WHERE "planilla"."revisiones_del_dia"."vigente";--> statement-breakpoint
CREATE UNIQUE INDEX "revisiones_del_dia_novedad_unica" ON "planilla"."revisiones_del_dia" USING btree ("novedad_id") WHERE "planilla"."revisiones_del_dia"."vigente" and "planilla"."revisiones_del_dia"."novedad_id" is not null;--> statement-breakpoint
CREATE INDEX "revisiones_del_dia_pendientes_idx" ON "planilla"."revisiones_del_dia" USING btree ("empresa_id","dia_id") WHERE "planilla"."revisiones_del_dia"."vigente" and "planilla"."revisiones_del_dia"."estado" = 'pendiente';--> statement-breakpoint
CREATE UNIQUE INDEX "renglones_del_dia_unico" ON "planilla"."renglones_del_dia" USING btree ("tarjeta_id","trabajador_id") WHERE "planilla"."renglones_del_dia"."vigente";--> statement-breakpoint
CREATE INDEX "renglones_del_dia_asistencia_idx" ON "planilla"."renglones_del_dia" USING btree ("asistencia_id");--> statement-breakpoint
CREATE INDEX "renglones_del_dia_precio_idx" ON "planilla"."renglones_del_dia" USING btree ("precio_de_labor_id") WHERE "planilla"."renglones_del_dia"."precio_de_labor_id" is not null;--> statement-breakpoint
CREATE INDEX "renglones_del_dia_novedad_idx" ON "planilla"."renglones_del_dia" USING btree ("novedad_id") WHERE "planilla"."renglones_del_dia"."novedad_id" is not null;--> statement-breakpoint
CREATE INDEX "renglones_del_dia_trabajador_idx" ON "planilla"."renglones_del_dia" USING btree ("trabajador_id","dia_id") WHERE "planilla"."renglones_del_dia"."vigente";--> statement-breakpoint
CREATE INDEX "renglones_del_dia_pendientes_idx" ON "planilla"."renglones_del_dia" USING btree ("empresa_id","tarjeta_id") WHERE "planilla"."renglones_del_dia"."vigente" and ("planilla"."renglones_del_dia"."precio_pendiente" or ("planilla"."renglones_del_dia"."forma" = 'destajo' and "planilla"."renglones_del_dia"."cantidad" is null));--> statement-breakpoint
CREATE INDEX "tarjetas_del_dia_dia_idx" ON "planilla"."tarjetas_del_dia" USING btree ("dia_id") WHERE "planilla"."tarjetas_del_dia"."vigente";--> statement-breakpoint
CREATE INDEX "tarjetas_del_dia_forma_idx" ON "planilla"."tarjetas_del_dia" USING btree ("forma_de_labor_id");--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_asistencia_del_dia_fk" FOREIGN KEY ("asistencia_del_dia_id","trabajador_id","empresa_id") REFERENCES "planilla"."asistencias_del_dia"("id","trabajador_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."asistencias_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."asistencias_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."asistencias_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."dias_de_cuadrilla" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."dias_de_cuadrilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."dias_de_cuadrilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."borradores_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "borradores_del_dia_del_usuario" ON "planilla"."borradores_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid) WITH CHECK (usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."revisiones_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."revisiones_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."revisiones_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."renglones_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."renglones_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."renglones_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."tarjetas_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."tarjetas_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."tarjetas_del_dia" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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