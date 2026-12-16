CREATE TABLE "planilla"."descuentos_programados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"concepto_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"forma" text NOT NULL,
	"cuota" numeric(14, 2),
	"porcentaje" numeric(7, 4),
	"monto_total" numeric(14, 2),
	"fecha_de_inicio" date NOT NULL,
	"juzgado" text,
	"expediente" text,
	"fecha_de_notificacion" date,
	"beneficiario_tercero_id" uuid,
	"autorizacion_escrita" boolean DEFAULT false NOT NULL,
	"alcanza_aguinaldo_y_bono14" boolean DEFAULT false NOT NULL,
	"incluye_bonificacion" boolean DEFAULT false NOT NULL,
	"alimentos_atrasados_desde" date,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"motivo" text,
	"cubierto_en_planilla_id" uuid,
	"forma_de_pago" text,
	"movimiento_id" uuid,
	"pagador" text,
	"pagado_por" uuid,
	"fecha_de_pago" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "descuentos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "descuentos_clase_valida" CHECK ("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun', 'anticipo', 'deuda_con_el_patrono', 'prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario')),
	CONSTRAINT "descuentos_forma_valida" CHECK ("planilla"."descuentos_programados"."forma" in ('cuota', 'porcentaje', 'monto_mensual')),
	CONSTRAINT "descuentos_forma_con_su_cuota" CHECK (("planilla"."descuentos_programados"."forma" = 'porcentaje' and "planilla"."descuentos_programados"."porcentaje" > 0 and "planilla"."descuentos_programados"."porcentaje" <= 100 and "planilla"."descuentos_programados"."cuota" is null)
        or ("planilla"."descuentos_programados"."forma" in ('cuota', 'monto_mensual') and "planilla"."descuentos_programados"."cuota" > 0 and "planilla"."descuentos_programados"."porcentaje" is null)),
	CONSTRAINT "descuentos_monto_total_positivo" CHECK ("planilla"."descuentos_programados"."monto_total" is null or "planilla"."descuentos_programados"."monto_total" > 0),
	CONSTRAINT "descuentos_condonable_con_total" CHECK ("planilla"."descuentos_programados"."clase" not in ('anticipo', 'deuda_con_el_patrono') or "planilla"."descuentos_programados"."monto_total" is not null),
	CONSTRAINT "descuentos_embargo_con_su_orden" CHECK (("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun')
          and char_length(trim("planilla"."descuentos_programados"."juzgado")) between 1 and 120
          and char_length(trim("planilla"."descuentos_programados"."expediente")) between 1 and 60
          and "planilla"."descuentos_programados"."fecha_de_notificacion" is not null)
        or ("planilla"."descuentos_programados"."clase" not in ('embargo_alimentos', 'embargo_comun')
          and "planilla"."descuentos_programados"."juzgado" is null and "planilla"."descuentos_programados"."expediente" is null and "planilla"."descuentos_programados"."fecha_de_notificacion" is null
          and not "planilla"."descuentos_programados"."alcanza_aguinaldo_y_bono14" and not "planilla"."descuentos_programados"."incluye_bonificacion")),
	CONSTRAINT "descuentos_alimentos_atrasados_solo_de_alimentos" CHECK ("planilla"."descuentos_programados"."alimentos_atrasados_desde" is null or "planilla"."descuentos_programados"."clase" = 'embargo_alimentos'),
	CONSTRAINT "descuentos_voluntario_con_autorizacion" CHECK ("planilla"."descuentos_programados"."clase" not in ('prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario') or "planilla"."descuentos_programados"."autorizacion_escrita"),
	CONSTRAINT "descuentos_estado_valido" CHECK ("planilla"."descuentos_programados"."estado" in ('vigente', 'por_pagar', 'terminado', 'anulado')),
	CONSTRAINT "descuentos_anulado_con_motivo" CHECK ("planilla"."descuentos_programados"."estado" in ('vigente', 'por_pagar') or "planilla"."descuentos_programados"."cubierto_en_planilla_id" is not null or char_length(trim("planilla"."descuentos_programados"."motivo")) between 5 and 300),
	CONSTRAINT "descuentos_por_pagar_sin_pago" CHECK ("planilla"."descuentos_programados"."estado" <> 'por_pagar' or ("planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."forma_de_pago" is null)),
	CONSTRAINT "descuentos_cubierto_solo_terminado" CHECK ("planilla"."descuentos_programados"."cubierto_en_planilla_id" is null or "planilla"."descuentos_programados"."estado" = 'terminado'),
	CONSTRAINT "descuentos_pago_de_anticipo" CHECK (("planilla"."descuentos_programados"."forma_de_pago" is null and "planilla"."descuentos_programados"."movimiento_id" is null and "planilla"."descuentos_programados"."pagador" is null and "planilla"."descuentos_programados"."fecha_de_pago" is null
          and "planilla"."descuentos_programados"."pagado_por" is null)
        or ("planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."fecha_de_pago" is not null
          and (("planilla"."descuentos_programados"."forma_de_pago" in ('transferencia', 'cheque') and "planilla"."descuentos_programados"."movimiento_id" is not null and "planilla"."descuentos_programados"."pagador" is null)
            or ("planilla"."descuentos_programados"."forma_de_pago" = 'efectivo_sin_banco' and "planilla"."descuentos_programados"."movimiento_id" is null and char_length(trim("planilla"."descuentos_programados"."pagador")) between 3 and 150))))
);
--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos" ADD COLUMN "afecta_base_embargable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD COLUMN "afecta_base_embargable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_programados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_programados_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_beneficiario_fk" FOREIGN KEY ("beneficiario_tercero_id","cuenta_id") REFERENCES "terceros"."terceros"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_cubierto_en_fk" FOREIGN KEY ("cubierto_en_planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "descuentos_trabajador_idx" ON "planilla"."descuentos_programados" USING btree ("trabajador_id","clase","fecha_de_notificacion");--> statement-breakpoint
CREATE INDEX "descuentos_estado_idx" ON "planilla"."descuentos_programados" USING btree ("empresa_id","estado");--> statement-breakpoint
CREATE UNIQUE INDEX "descuentos_movimiento_unico" ON "planilla"."descuentos_programados" USING btree ("movimiento_id") WHERE "planilla"."descuentos_programados"."movimiento_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_descuento_fk" FOREIGN KEY ("descuento_programado_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."descuentos_programados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."descuentos_programados" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."descuentos_programados" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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