CREATE TABLE "planilla"."protecciones_de_maternidad" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"relacion_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"fecha_de_aviso" date NOT NULL,
	"fecha_de_certificacion" date,
	"fecha_probable_de_parto" date,
	"fecha_real_de_parto" date,
	"fecha_fin_de_lactancia" date,
	"fecha_fin_de_proteccion" date,
	"juzgado" text,
	"expediente" text,
	"fecha_de_autorizacion" date,
	"anulada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "protecciones_de_maternidad_autorizacion_valida" CHECK (("planilla"."protecciones_de_maternidad"."juzgado" is null) = ("planilla"."protecciones_de_maternidad"."expediente" is null)
      and ("planilla"."protecciones_de_maternidad"."juzgado" is null) = ("planilla"."protecciones_de_maternidad"."fecha_de_autorizacion" is null)
      and ("planilla"."protecciones_de_maternidad"."juzgado" is null or char_length("planilla"."protecciones_de_maternidad"."juzgado") between 1 and 120)
      and ("planilla"."protecciones_de_maternidad"."expediente" is null or char_length("planilla"."protecciones_de_maternidad"."expediente") between 1 and 120)),
	CONSTRAINT "protecciones_de_maternidad_certificacion_valida" CHECK ("planilla"."protecciones_de_maternidad"."fecha_de_certificacion" is null or "planilla"."protecciones_de_maternidad"."fecha_de_certificacion" >= "planilla"."protecciones_de_maternidad"."fecha_de_aviso"),
	CONSTRAINT "protecciones_de_maternidad_lactancia_valida" CHECK ("planilla"."protecciones_de_maternidad"."fecha_fin_de_lactancia" is null or ("planilla"."protecciones_de_maternidad"."fecha_real_de_parto" is not null and "planilla"."protecciones_de_maternidad"."fecha_fin_de_lactancia" > "planilla"."protecciones_de_maternidad"."fecha_real_de_parto")),
	CONSTRAINT "protecciones_de_maternidad_cierre_valido" CHECK ("planilla"."protecciones_de_maternidad"."fecha_fin_de_proteccion" is null or "planilla"."protecciones_de_maternidad"."fecha_fin_de_proteccion" >= "planilla"."protecciones_de_maternidad"."fecha_de_aviso")
);
--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" DROP CONSTRAINT "parametros_legales_clave_valida";--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id","trabajador_id","localidad_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","trabajador_id","localidad_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_relacion_grupo_fk" FOREIGN KEY ("relacion_id","empresa_id","grupo_de_pago_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","grupo_de_pago_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."protecciones_de_maternidad" ADD CONSTRAINT "protecciones_de_maternidad_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "protecciones_de_maternidad_aviso_unico" ON "planilla"."protecciones_de_maternidad" USING btree ("empresa_id","relacion_id","fecha_de_aviso") WHERE "planilla"."protecciones_de_maternidad"."anulada_en" is null;--> statement-breakpoint
CREATE INDEX "protecciones_de_maternidad_trabajador_idx" ON "planilla"."protecciones_de_maternidad" USING btree ("trabajador_id");--> statement-breakpoint
CREATE INDEX "protecciones_de_maternidad_relacion_idx" ON "planilla"."protecciones_de_maternidad" USING btree ("relacion_id");--> statement-breakpoint
CREATE INDEX "protecciones_de_maternidad_localidad_idx" ON "planilla"."protecciones_de_maternidad" USING btree ("localidad_id");--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ADD CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_comun_max_pct', 'embargo_adicional_con_alimentos_pct', 'embargo_total_max_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas', 'aguinaldo_pct', 'bono_14_pct', 'vacaciones_dias_por_anio', 'vacaciones_meses_promedio_agricola', 'vacaciones_meses_promedio_general', 'vacaciones_dias_minimos_trabajados', 'finiquito_periodos_anteriores_max', 'contrato_verbal_dias_max', 'contrato_verbal_obra_monto_max', 'lactancia_meses'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."protecciones_de_maternidad" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."protecciones_de_maternidad" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."protecciones_de_maternidad" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "solo_con_datos_sensibles" ON "planilla"."protecciones_de_maternidad" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (current_setting('app.datos_sensibles', true) = 'si') WITH CHECK (current_setting('app.datos_sensibles', true) = 'si');