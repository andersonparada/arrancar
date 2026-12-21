CREATE TABLE "planilla"."abonos_y_reintegros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"forma" text NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text NOT NULL,
	"movimiento_id" uuid,
	"recibido_por" text,
	"novedad_id" uuid,
	"termino_el_descuento" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "abonos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "abonos_tipo_y_forma" CHECK (("planilla"."abonos_y_reintegros"."tipo" = 'abono' and "planilla"."abonos_y_reintegros"."forma" in ('efectivo', 'deposito'))
        or ("planilla"."abonos_y_reintegros"."tipo" = 'reintegro' and "planilla"."abonos_y_reintegros"."forma" in ('en_planilla', 'transferencia', 'cheque'))),
	CONSTRAINT "abonos_forma_completa" CHECK (("planilla"."abonos_y_reintegros"."forma" = 'efectivo' and "planilla"."abonos_y_reintegros"."recibido_por" is not null
            and char_length(trim("planilla"."abonos_y_reintegros"."recibido_por")) between 3 and 150
            and "planilla"."abonos_y_reintegros"."movimiento_id" is null and "planilla"."abonos_y_reintegros"."novedad_id" is null)
        or ("planilla"."abonos_y_reintegros"."forma" in ('deposito', 'transferencia', 'cheque') and "planilla"."abonos_y_reintegros"."movimiento_id" is not null
            and "planilla"."abonos_y_reintegros"."recibido_por" is null and "planilla"."abonos_y_reintegros"."novedad_id" is null)
        or ("planilla"."abonos_y_reintegros"."forma" = 'en_planilla' and "planilla"."abonos_y_reintegros"."novedad_id" is not null
            and "planilla"."abonos_y_reintegros"."movimiento_id" is null and "planilla"."abonos_y_reintegros"."recibido_por" is null)),
	CONSTRAINT "abonos_monto_positivo" CHECK ("planilla"."abonos_y_reintegros"."monto" > 0),
	CONSTRAINT "abonos_motivo_largo" CHECK (char_length(trim("planilla"."abonos_y_reintegros"."motivo")) between 10 and 300),
	CONSTRAINT "abonos_termina_solo_el_abono" CHECK (not "planilla"."abonos_y_reintegros"."termino_el_descuento" or "planilla"."abonos_y_reintegros"."tipo" = 'abono'),
	CONSTRAINT "abonos_estado_y_anulacion" CHECK (("planilla"."abonos_y_reintegros"."estado" = 'vigente' and "planilla"."abonos_y_reintegros"."fecha_de_anulacion" is null and "planilla"."abonos_y_reintegros"."motivo_de_anulacion" is null)
        or ("planilla"."abonos_y_reintegros"."estado" = 'anulado' and "planilla"."abonos_y_reintegros"."fecha_de_anulacion" is not null and "planilla"."abonos_y_reintegros"."motivo_de_anulacion" is not null
            and char_length(trim("planilla"."abonos_y_reintegros"."motivo_de_anulacion")) between 10 and 300))
);
--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "subtipo_de_deuda" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "constancia_tipo" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "constancia_numero" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "constancia_fecha" date;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "constancia_archivo_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "periodos_minimos_del_plan" smallint;--> statement-breakpoint
-- Los anticipos anteriores se crearon con el mínimo legal de cinco períodos (CT art. 99).
UPDATE "planilla"."descuentos_programados" SET "periodos_minimos_del_plan" = 5 WHERE "clase" = 'anticipo';--> statement-breakpoint
-- La llave de los abonos y reintegros necesita la restricción única antes.
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_alcance_unico" UNIQUE("id","localidad_id","grupo_de_pago_id","empresa_id");--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_y_reintegros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_novedad_fk" FOREIGN KEY ("novedad_id","empresa_id") REFERENCES "planilla"."novedades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abonos_descuento_idx" ON "planilla"."abonos_y_reintegros" USING btree ("descuento_id","fecha");--> statement-breakpoint
CREATE INDEX "abonos_lista_idx" ON "planilla"."abonos_y_reintegros" USING btree ("empresa_id","tipo","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "abonos_movimiento_unico" ON "planilla"."abonos_y_reintegros" USING btree ("movimiento_id") WHERE "planilla"."abonos_y_reintegros"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "abonos_novedad_unico" ON "planilla"."abonos_y_reintegros" USING btree ("novedad_id") WHERE "planilla"."abonos_y_reintegros"."novedad_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_archivo_fk" FOREIGN KEY ("constancia_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "descuentos_constancia_archivo_idx" ON "planilla"."descuentos_programados" USING btree ("constancia_archivo_id") WHERE "planilla"."descuentos_programados"."constancia_archivo_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_deuda_con_subtipo" CHECK (("planilla"."descuentos_programados"."clase" = 'deuda_con_el_patrono') = ("planilla"."descuentos_programados"."subtipo_de_deuda" is not null));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_subtipo_valido" CHECK ("planilla"."descuentos_programados"."subtipo_de_deuda" is null or "planilla"."descuentos_programados"."subtipo_de_deuda" in ('prestamo', 'tienda_o_comisariato', 'danos'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_segun_la_clase" CHECK (coalesce(
        ("planilla"."descuentos_programados"."clase" = 'deuda_con_el_patrono' and (
            ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'prestamo' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado')
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'tienda_o_comisariato' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_de_venta' and "planilla"."descuentos_programados"."constancia_numero" is not null)
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'danos' and ("planilla"."descuentos_programados"."constancia_tipo" = 'aceptacion_escrita'
              or ("planilla"."descuentos_programados"."constancia_tipo" = 'sentencia' and "planilla"."descuentos_programados"."constancia_numero" is not null)))))
        or ("planilla"."descuentos_programados"."clase" = 'anticipo' and ("planilla"."descuentos_programados"."constancia_tipo" is null or "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado'))
        or ("planilla"."descuentos_programados"."clase" not in ('deuda_con_el_patrono', 'anticipo') and "planilla"."descuentos_programados"."constancia_tipo" is null),
        false));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_completa" CHECK (("planilla"."descuentos_programados"."constancia_tipo" is null and "planilla"."descuentos_programados"."constancia_numero" is null and "planilla"."descuentos_programados"."constancia_fecha" is null and "planilla"."descuentos_programados"."constancia_archivo_id" is null)
        or ("planilla"."descuentos_programados"."constancia_tipo" is not null and ("planilla"."descuentos_programados"."constancia_numero" is not null or "planilla"."descuentos_programados"."constancia_fecha" is not null)));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_numero_largo" CHECK ("planilla"."descuentos_programados"."constancia_numero" is null or char_length(trim("planilla"."descuentos_programados"."constancia_numero")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_anticipo_con_periodos" CHECK (("planilla"."descuentos_programados"."clase" = 'anticipo') = ("planilla"."descuentos_programados"."periodos_minimos_del_plan" is not null)
        and ("planilla"."descuentos_programados"."periodos_minimos_del_plan" is null or "planilla"."descuentos_programados"."periodos_minimos_del_plan" >= 5));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."abonos_y_reintegros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."abonos_y_reintegros" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."abonos_y_reintegros" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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