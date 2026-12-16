CREATE TABLE "planilla"."computos_de_finiquito" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"prestacion" text NOT NULL,
	"periodo_de_prestacion" date,
	"computo_desde" date NOT NULL,
	"computo_hasta" date NOT NULL,
	"dias_computados" numeric(6, 2) NOT NULL,
	"ventana_desde" date NOT NULL,
	"ventana_hasta" date NOT NULL,
	"metodo" text NOT NULL,
	"base_de_la_ventana" numeric(14, 2) NOT NULL,
	"salario_usado" numeric(14, 2) NOT NULL,
	"salario_alternativo" numeric(14, 2),
	"divisor_anual" smallint NOT NULL,
	"dias_de_derecho" numeric(6, 2),
	"dias_gozados" numeric(6, 2),
	"dias_pendientes_iniciales" numeric(6, 2),
	"calculado" numeric(14, 2) NOT NULL,
	"ya_pagado" numeric(14, 2) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"provisionado" numeric(14, 2) NOT NULL,
	"parametros" jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "computos_de_finiquito_unico" UNIQUE NULLS NOT DISTINCT("recibo_id","prestacion","periodo_de_prestacion"),
	CONSTRAINT "computos_de_finiquito_prestacion_valida" CHECK ("planilla"."computos_de_finiquito"."prestacion" in ('aguinaldo', 'bono_14', 'vacaciones')),
	CONSTRAINT "computos_de_finiquito_metodo_valido" CHECK ("planilla"."computos_de_finiquito"."metodo" in ('salario_vigente', 'promedio', 'doceava')),
	CONSTRAINT "computos_de_finiquito_divisor_valido" CHECK ("planilla"."computos_de_finiquito"."divisor_anual" in (360, 365)),
	CONSTRAINT "computos_de_finiquito_rango_valido" CHECK ("planilla"."computos_de_finiquito"."computo_hasta" >= "planilla"."computos_de_finiquito"."computo_desde" and "planilla"."computos_de_finiquito"."ventana_hasta" >= "planilla"."computos_de_finiquito"."ventana_desde"),
	CONSTRAINT "computos_de_finiquito_periodo_valido" CHECK (("planilla"."computos_de_finiquito"."prestacion" in ('aguinaldo', 'bono_14')) = ("planilla"."computos_de_finiquito"."periodo_de_prestacion" is not null) and ("planilla"."computos_de_finiquito"."periodo_de_prestacion" is null or (extract(day from "planilla"."computos_de_finiquito"."periodo_de_prestacion") = 1 and extract(month from "planilla"."computos_de_finiquito"."periodo_de_prestacion") = case "planilla"."computos_de_finiquito"."prestacion" when 'aguinaldo' then 12 else 7 end))),
	CONSTRAINT "computos_de_finiquito_vacaciones_con_dias" CHECK (("planilla"."computos_de_finiquito"."prestacion" = 'vacaciones') = ("planilla"."computos_de_finiquito"."dias_de_derecho" is not null and "planilla"."computos_de_finiquito"."dias_gozados" is not null and "planilla"."computos_de_finiquito"."dias_pendientes_iniciales" is not null) and ("planilla"."computos_de_finiquito"."prestacion" = 'vacaciones' or ("planilla"."computos_de_finiquito"."dias_de_derecho" is null and "planilla"."computos_de_finiquito"."dias_gozados" is null and "planilla"."computos_de_finiquito"."dias_pendientes_iniciales" is null))),
	CONSTRAINT "computos_de_finiquito_montos_validos" CHECK ("planilla"."computos_de_finiquito"."dias_computados" >= 0 and "planilla"."computos_de_finiquito"."base_de_la_ventana" >= 0 and "planilla"."computos_de_finiquito"."salario_usado" >= 0 and "planilla"."computos_de_finiquito"."calculado" >= 0 and "planilla"."computos_de_finiquito"."ya_pagado" >= 0 and "planilla"."computos_de_finiquito"."monto" = greatest("planilla"."computos_de_finiquito"."calculado" - "planilla"."computos_de_finiquito"."ya_pagado", 0) and "planilla"."computos_de_finiquito"."provisionado" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."computos_de_finiquito" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" DROP CONSTRAINT "parametros_legales_clave_valida";--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD COLUMN "periodo_de_prestacion" date;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "periodo_de_prestacion" date;--> statement-breakpoint
ALTER TABLE "planilla"."computos_de_finiquito" ADD CONSTRAINT "computos_de_finiquito_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."computos_de_finiquito" ADD CONSTRAINT "computos_de_finiquito_recibo_fk" FOREIGN KEY ("recibo_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."recibos"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "computos_de_finiquito_recibo_idx" ON "planilla"."computos_de_finiquito" USING btree ("recibo_id","localidad_id","grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "recibos_relacion_idx" ON "planilla"."recibos" USING btree ("relacion_id","periodo_hasta");--> statement-breakpoint
CREATE UNIQUE INDEX "recibos_finiquito_por_relacion" ON "planilla"."recibos" USING btree ("relacion_id") WHERE "planilla"."recibos"."tipo_de_planilla" = 'finiquito' and "planilla"."recibos"."vigente";--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_periodo_de_prestacion_valido" CHECK ("planilla"."lineas_de_recibo"."periodo_de_prestacion" is null or ("planilla"."lineas_de_recibo"."naturaleza" in ('aguinaldo', 'bono_14') and extract(day from "planilla"."lineas_de_recibo"."periodo_de_prestacion") = 1 and extract(month from "planilla"."lineas_de_recibo"."periodo_de_prestacion") = case "planilla"."lineas_de_recibo"."naturaleza" when 'aguinaldo' then 12 else 7 end));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_periodo_de_prestacion_valido" CHECK ("planilla"."novedades"."periodo_de_prestacion" is null or ("planilla"."novedades"."clase" = 'monto' and extract(day from "planilla"."novedades"."periodo_de_prestacion") = 1 and extract(month from "planilla"."novedades"."periodo_de_prestacion") in (7, 12)));--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ADD CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_comun_max_pct', 'embargo_adicional_con_alimentos_pct', 'embargo_total_max_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas', 'aguinaldo_pct', 'bono_14_pct', 'vacaciones_dias_por_anio', 'vacaciones_meses_promedio_agricola', 'vacaciones_meses_promedio_general', 'vacaciones_dias_minimos_trabajados', 'finiquito_periodos_anteriores_max', 'contrato_verbal_dias_max', 'contrato_verbal_obra_monto_max'));--> statement-breakpoint
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_finiquito_de_un_dia" CHECK ("planilla"."recibos"."tipo_de_planilla" <> 'finiquito' or "planilla"."recibos"."periodo_desde" = "planilla"."recibos"."periodo_hasta");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."computos_de_finiquito" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."computos_de_finiquito" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."computos_de_finiquito" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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