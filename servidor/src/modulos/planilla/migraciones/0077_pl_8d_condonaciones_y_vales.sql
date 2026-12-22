CREATE TABLE "planilla"."condonaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"origen" text NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2),
	"saldo_desconocido" boolean DEFAULT false NOT NULL,
	"motivo" text NOT NULL,
	"tratamiento" text NOT NULL,
	"novedad_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "condonaciones_origen_valido" CHECK ("planilla"."condonaciones"."origen" in ('terminar', 'anular', 'corregir')),
	CONSTRAINT "condonaciones_tratamiento_valido" CHECK ("planilla"."condonaciones"."tratamiento" in ('ingreso_afecto_en_planilla', 'solo_avisar')),
	CONSTRAINT "condonaciones_monto_o_desconocido" CHECK (("planilla"."condonaciones"."monto" is null) = "planilla"."condonaciones"."saldo_desconocido" and ("planilla"."condonaciones"."monto" is null or "planilla"."condonaciones"."monto" > 0)),
	CONSTRAINT "condonaciones_motivo_largo" CHECK (char_length(trim("planilla"."condonaciones"."motivo")) between 10 and 300),
	CONSTRAINT "condonaciones_ingreso_segun_tratamiento" CHECK (("planilla"."condonaciones"."tratamiento" = 'ingreso_afecto_en_planilla' and "planilla"."condonaciones"."monto" is not null) = ("planilla"."condonaciones"."novedad_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos" DROP CONSTRAINT "conceptos_de_planilla_tipo_y_naturaleza";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_forma_valida";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_forma_con_su_cuota";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" DROP CONSTRAINT "novedades_origen_valido";--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD CONSTRAINT "condonaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD CONSTRAINT "condonaciones_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD CONSTRAINT "condonaciones_novedad_fk" FOREIGN KEY ("novedad_id","empresa_id") REFERENCES "planilla"."novedades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "condonaciones_descuento_idx" ON "planilla"."condonaciones" USING btree ("descuento_id");--> statement-breakpoint
CREATE INDEX "condonaciones_fecha_idx" ON "planilla"."condonaciones" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "condonaciones_novedad_unico" ON "planilla"."condonaciones" USING btree ("novedad_id") WHERE "planilla"."condonaciones"."novedad_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos" ADD CONSTRAINT "conceptos_de_planilla_tipo_y_naturaleza" CHECK (("planilla"."conceptos"."tipo" = 'ingreso' and "planilla"."conceptos"."naturaleza" in ('salario_ordinario', 'salario_extraordinario', 'comision', 'especie_alimentos_campo', 'ventaja_economica', 'bonificacion_voluntaria', 'bonificacion_incentivo', 'bonificacion_productividad_documentada', 'vacaciones_gozadas', 'vacaciones_compensadas', 'aguinaldo', 'bono_14', 'indemnizacion', 'complemento_de_subsidio', 'reembolso', 'condonacion_de_deuda', 'reintegro_de_descuento')) or ("planilla"."conceptos"."tipo" = 'descuento' and "planilla"."conceptos"."naturaleza" in ('condonacion_aplicada', 'igss_laboral', 'isr', 'embargo_alimentos', 'embargo_judicial', 'anticipo', 'prestamo_de_tercero', 'cuota_sindical', 'otro_descuento_voluntario', 'ajuste_de_neto')) or ("planilla"."conceptos"."tipo" = 'aporte_patronal' and "planilla"."conceptos"."naturaleza" in ('igss_laboral_asumida', 'igss_patronal', 'irtra', 'intecap')) or ("planilla"."conceptos"."tipo" = 'provision' and "planilla"."conceptos"."naturaleza" in ('provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones', 'provision_indemnizacion', 'provision_cuotas_omitidas')));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_vale_solo_de_anticipo" CHECK ("planilla"."descuentos_programados"."forma" <> 'vale_del_periodo' or "planilla"."descuentos_programados"."clase" = 'anticipo');--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_forma_valida" CHECK ("planilla"."descuentos_programados"."forma" in ('cuota', 'porcentaje', 'monto_mensual', 'vale_del_periodo'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_forma_con_su_cuota" CHECK (("planilla"."descuentos_programados"."forma" = 'porcentaje' and "planilla"."descuentos_programados"."porcentaje" > 0 and "planilla"."descuentos_programados"."porcentaje" <= 100 and "planilla"."descuentos_programados"."cuota" is null)
        or ("planilla"."descuentos_programados"."forma" in ('cuota', 'monto_mensual') and "planilla"."descuentos_programados"."cuota" > 0 and "planilla"."descuentos_programados"."porcentaje" is null)
        or ("planilla"."descuentos_programados"."forma" = 'vale_del_periodo' and "planilla"."descuentos_programados"."cuota" is null and "planilla"."descuentos_programados"."porcentaje" is null));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_origen_valido" CHECK ("planilla"."novedades"."origen" in ('manual', 'cultivos', 'ganaderia', 'descuentos'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."condonaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."condonaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."condonaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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