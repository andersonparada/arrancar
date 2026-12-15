CREATE TABLE "planilla"."saldos_iniciales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"relacion_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"fecha_de_corte" date NOT NULL,
	"ordinario_desde_dic" numeric(14, 2) DEFAULT '0' NOT NULL,
	"ordinario_desde_jul" numeric(14, 2) DEFAULT '0' NOT NULL,
	"promedio_ultimos6_meses" numeric(14, 2) DEFAULT '0' NOT NULL,
	"dias_de_vacaciones_pendientes" numeric(5, 2) DEFAULT '0' NOT NULL,
	"provision_aguinaldo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"provision_bono14" numeric(14, 2) DEFAULT '0' NOT NULL,
	"provision_vacaciones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"provision_indemnizacion" numeric(14, 2) DEFAULT '0' NOT NULL,
	"isr_retenido_en_el_anio" numeric(14, 2) DEFAULT '0' NOT NULL,
	"aguinaldo_pagado_del_periodo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"bono14_pagado_del_periodo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"promedio_diario_de_vacaciones" numeric(14, 2) DEFAULT '0' NOT NULL,
	"aguinaldo_pendiente_periodo_anterior" numeric(14, 2) DEFAULT '0' NOT NULL,
	"bono14_pendiente_periodo_anterior" numeric(14, 2) DEFAULT '0' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "saldos_iniciales_relacion_unico" UNIQUE("empresa_id","relacion_id"),
	CONSTRAINT "saldos_iniciales_no_negativos" CHECK ("planilla"."saldos_iniciales"."ordinario_desde_dic" >= 0 and "planilla"."saldos_iniciales"."ordinario_desde_jul" >= 0 and "planilla"."saldos_iniciales"."promedio_ultimos6_meses" >= 0 and "planilla"."saldos_iniciales"."dias_de_vacaciones_pendientes" >= 0 and "planilla"."saldos_iniciales"."provision_aguinaldo" >= 0 and "planilla"."saldos_iniciales"."provision_bono14" >= 0 and "planilla"."saldos_iniciales"."provision_vacaciones" >= 0 and "planilla"."saldos_iniciales"."provision_indemnizacion" >= 0 and "planilla"."saldos_iniciales"."isr_retenido_en_el_anio" >= 0 and "planilla"."saldos_iniciales"."aguinaldo_pagado_del_periodo" >= 0 and "planilla"."saldos_iniciales"."bono14_pagado_del_periodo" >= 0 and "planilla"."saldos_iniciales"."promedio_diario_de_vacaciones" >= 0 and "planilla"."saldos_iniciales"."aguinaldo_pendiente_periodo_anterior" >= 0 and "planilla"."saldos_iniciales"."bono14_pendiente_periodo_anterior" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saldos_iniciales_trabajador_idx" ON "planilla"."saldos_iniciales" USING btree ("trabajador_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."saldos_iniciales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."saldos_iniciales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."saldos_iniciales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
ALTER TABLE "planilla"."saldos_iniciales" DROP CONSTRAINT "saldos_iniciales_relacion_fk";
--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_id_ubicacion_unico" UNIQUE("id","empresa_id","trabajador_id","localidad_id");
--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_id_grupo_unico" UNIQUE("id","empresa_id","grupo_de_pago_id");
--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_relacion_grupo_fk" FOREIGN KEY ("relacion_id","empresa_id","grupo_de_pago_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","grupo_de_pago_id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id","trabajador_id","localidad_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","trabajador_id","localidad_id") ON DELETE cascade ON UPDATE cascade;
