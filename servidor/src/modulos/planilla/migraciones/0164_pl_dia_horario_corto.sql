CREATE TABLE "planilla"."horarios_cortos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuadrilla_id" uuid,
	"dia_de_la_semana" smallint NOT NULL,
	"modo" text NOT NULL,
	"horas" numeric(4, 2),
	"vigente_desde" date NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "horarios_cortos_modo_valido" CHECK ("planilla"."horarios_cortos"."modo" in ('corto', 'todo_el_dia', 'se_pregunta', 'como_la_empresa')),
	CONSTRAINT "horarios_cortos_dia_valido" CHECK ("planilla"."horarios_cortos"."dia_de_la_semana" between 1 and 7),
	CONSTRAINT "horarios_cortos_horas_del_corto" CHECK (("planilla"."horarios_cortos"."modo" = 'corto') = ("planilla"."horarios_cortos"."horas" is not null)),
	CONSTRAINT "horarios_cortos_horas_validas" CHECK ("planilla"."horarios_cortos"."horas" > 0 and "planilla"."horarios_cortos"."horas" < 8),
	CONSTRAINT "horarios_cortos_como_la_empresa" CHECK ("planilla"."horarios_cortos"."modo" <> 'como_la_empresa' or "planilla"."horarios_cortos"."cuadrilla_id" is not null),
	CONSTRAINT "horarios_cortos_motivo_valido" CHECK (("planilla"."horarios_cortos"."motivo" is null or (char_length("planilla"."horarios_cortos"."motivo") between 1 and 300 and "planilla"."horarios_cortos"."motivo" = btrim("planilla"."horarios_cortos"."motivo")))),
	CONSTRAINT "horarios_cortos_motivo_largo" CHECK (char_length("planilla"."horarios_cortos"."motivo") >= 10),
	CONSTRAINT "horarios_cortos_estado_valido" CHECK ("planilla"."horarios_cortos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "horarios_cortos_anulacion_completa" CHECK (("planilla"."horarios_cortos"."estado" = 'anulado') = ("planilla"."horarios_cortos"."anulado_en" is not null) and ("planilla"."horarios_cortos"."anulado_en" is null) = ("planilla"."horarios_cortos"."anulado_por" is null) and ("planilla"."horarios_cortos"."anulado_en" is null) = ("planilla"."horarios_cortos"."motivo_de_anulacion" is null) and ("planilla"."horarios_cortos"."motivo_de_anulacion" is null or char_length("planilla"."horarios_cortos"."motivo_de_anulacion") between 10 and 300))
);
--> statement-breakpoint
ALTER TABLE "planilla"."horarios_cortos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" DROP CONSTRAINT "asistencias_del_dia_causa_valida";--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" DROP CONSTRAINT "revisiones_del_dia_causa_valida";--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" DROP CONSTRAINT "revisiones_del_dia_atencion_segun_causa";--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD COLUMN "parte_de_la_jornada" numeric(5, 4);--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD COLUMN "por_hora_solo_minimo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD COLUMN "horas_del_dia_corto" numeric(4, 2);--> statement-breakpoint
ALTER TABLE "planilla"."horarios_cortos" ADD CONSTRAINT "horarios_cortos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."horarios_cortos" ADD CONSTRAINT "horarios_cortos_cuadrilla_fk" FOREIGN KEY ("cuadrilla_id","empresa_id") REFERENCES "planilla"."cuadrillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "horarios_cortos_unico" ON "planilla"."horarios_cortos" USING btree ("empresa_id",coalesce("cuadrilla_id", '00000000-0000-0000-0000-000000000000'::uuid),"dia_de_la_semana","vigente_desde") WHERE "planilla"."horarios_cortos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "horarios_cortos_cuadrilla_idx" ON "planilla"."horarios_cortos" USING btree ("cuadrilla_id","empresa_id") WHERE "planilla"."horarios_cortos"."cuadrilla_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_parte_de_la_jornada_valida" CHECK ("planilla"."asistencias_del_dia"."parte_de_la_jornada" is null or ("planilla"."asistencias_del_dia"."parte_de_la_jornada" > 0 and "planilla"."asistencias_del_dia"."parte_de_la_jornada" < 1 and "planilla"."asistencias_del_dia"."situacion" = 'presente'));--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_causa_valida" CHECK (("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is null or "planilla"."asistencias_del_dia"."causa_del_dia_incompleto" in ('acordado', 'lluvia', 'empresa', 'horario_normal')) and case when "planilla"."asistencias_del_dia"."causa_del_dia_incompleto" = 'horario_normal' and "planilla"."asistencias_del_dia"."parte" = 1 then "planilla"."asistencias_del_dia"."situacion" = 'presente' and "planilla"."asistencias_del_dia"."parte_de_la_jornada" is not null else ("planilla"."asistencias_del_dia"."situacion" = 'presente' and "planilla"."asistencias_del_dia"."parte" < 1) = ("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is not null) end);--> statement-breakpoint
ALTER TABLE "planilla"."dias_de_cuadrilla" ADD CONSTRAINT "dias_de_cuadrilla_horas_del_dia_corto_validas" CHECK ("planilla"."dias_de_cuadrilla"."horas_del_dia_corto" > 0 and "planilla"."dias_de_cuadrilla"."horas_del_dia_corto" < 8);--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_causa_valida" CHECK ("planilla"."revisiones_del_dia"."causa" in ('descanso_o_asueto', 'horas_sobre_el_maximo', 'horas_en_labor_peligrosa', 'horas_extra_con_tareas', 'horas_antes_del_limite'));--> statement-breakpoint
ALTER TABLE "planilla"."revisiones_del_dia" ADD CONSTRAINT "revisiones_del_dia_atencion_segun_causa" CHECK ("planilla"."revisiones_del_dia"."atencion" is null or "planilla"."revisiones_del_dia"."atencion" = 'pagada_aparte' or ("planilla"."revisiones_del_dia"."atencion" = 'pagada_con_recargo' and "planilla"."revisiones_del_dia"."causa" = 'descanso_o_asueto') or ("planilla"."revisiones_del_dia"."atencion" = 'pagada_como_extra' and "planilla"."revisiones_del_dia"."causa" in ('horas_sobre_el_maximo', 'horas_en_labor_peligrosa', 'horas_antes_del_limite')));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."horarios_cortos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);