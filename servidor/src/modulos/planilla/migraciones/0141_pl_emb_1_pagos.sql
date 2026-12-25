CREATE TABLE "planilla"."pagos_de_retenciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"de_embargo" boolean DEFAULT false NOT NULL,
	"descuento_id" uuid,
	"localidad_id" uuid,
	"grupo_de_pago_id" uuid,
	"beneficiario_tercero_id" uuid NOT NULL,
	"entrega" text NOT NULL,
	"receptor" text NOT NULL,
	"cuenta_de_entrega" text,
	"forma" text NOT NULL,
	"movimiento_id" uuid,
	"medio_real" text,
	"pagador" text,
	"referencia_del_medio" text,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"comprobante_numero" text,
	"comprobante_fecha" date,
	"separacion" text NOT NULL,
	"motivo_de_separacion" text,
	"coincidencias" text[] DEFAULT '{}' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"anulado_por" uuid,
	"anulado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_retenciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "pagos_de_retenciones_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "pagos_de_retenciones_alcance_completo" CHECK (num_nonnulls("planilla"."pagos_de_retenciones"."descuento_id", "planilla"."pagos_de_retenciones"."localidad_id", "planilla"."pagos_de_retenciones"."grupo_de_pago_id") in (0, 3)),
	CONSTRAINT "pagos_de_retenciones_de_embargo" CHECK ("planilla"."pagos_de_retenciones"."de_embargo" = ("planilla"."pagos_de_retenciones"."descuento_id" is not null)),
	CONSTRAINT "pagos_de_retenciones_entrega_valida" CHECK ("planilla"."pagos_de_retenciones"."entrega" in ('al_beneficiario', 'a_una_cuenta', 'al_juzgado')),
	CONSTRAINT "pagos_de_retenciones_receptor_largo" CHECK (char_length(trim("planilla"."pagos_de_retenciones"."receptor")) between 3 and 150),
	CONSTRAINT "pagos_de_retenciones_cuenta_segun_la_entrega" CHECK (("planilla"."pagos_de_retenciones"."cuenta_de_entrega" is not null) = ("planilla"."pagos_de_retenciones"."entrega" = 'a_una_cuenta')),
	CONSTRAINT "pagos_de_retenciones_forma_valida" CHECK ("planilla"."pagos_de_retenciones"."forma" in ('transferencia', 'sin_banco')),
	CONSTRAINT "pagos_de_retenciones_movimiento" CHECK (("planilla"."pagos_de_retenciones"."movimiento_id" is not null) = ("planilla"."pagos_de_retenciones"."forma" = 'transferencia')),
	CONSTRAINT "pagos_de_retenciones_sin_banco" CHECK (("planilla"."pagos_de_retenciones"."medio_real" is not null) = ("planilla"."pagos_de_retenciones"."forma" = 'sin_banco')
        and ("planilla"."pagos_de_retenciones"."pagador" is not null) = ("planilla"."pagos_de_retenciones"."forma" = 'sin_banco')
        and ("planilla"."pagos_de_retenciones"."referencia_del_medio" is null or "planilla"."pagos_de_retenciones"."forma" = 'sin_banco')),
	CONSTRAINT "pagos_de_retenciones_monto_positivo" CHECK ("planilla"."pagos_de_retenciones"."monto" > 0),
	CONSTRAINT "pagos_de_retenciones_comprobante" CHECK (("planilla"."pagos_de_retenciones"."comprobante_numero" is null) = ("planilla"."pagos_de_retenciones"."comprobante_fecha" is null)),
	CONSTRAINT "pagos_de_retenciones_separacion_valida" CHECK ("planilla"."pagos_de_retenciones"."separacion" in ('cumplida', 'excepcion')),
	CONSTRAINT "pagos_de_retenciones_motivo_de_separacion" CHECK (("planilla"."pagos_de_retenciones"."motivo_de_separacion" is not null) = ("planilla"."pagos_de_retenciones"."separacion" = 'excepcion')
        and coalesce(char_length(trim("planilla"."pagos_de_retenciones"."motivo_de_separacion")) between 10 and 300, true)),
	CONSTRAINT "pagos_de_retenciones_coincidencias_validas" CHECK ("planilla"."pagos_de_retenciones"."coincidencias" <@ array['registro_la_orden', 'aprobo_la_planilla', 'fijo_el_receptor', 'autorizo_el_cambio', 'registro_el_destino', 'no_consta']::text[]),
	CONSTRAINT "pagos_de_retenciones_estado_valido" CHECK ("planilla"."pagos_de_retenciones"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "pagos_de_retenciones_anulacion_completa" CHECK (num_nonnulls("planilla"."pagos_de_retenciones"."fecha_de_anulacion", "planilla"."pagos_de_retenciones"."motivo_de_anulacion", "planilla"."pagos_de_retenciones"."anulado_por", "planilla"."pagos_de_retenciones"."anulado_en")
        = case when "planilla"."pagos_de_retenciones"."estado" = 'anulado' then 4 else 0 end),
	CONSTRAINT "pagos_de_retenciones_fecha_de_anulacion" CHECK ("planilla"."pagos_de_retenciones"."fecha_de_anulacion" >= "planilla"."pagos_de_retenciones"."fecha")
);
--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."renglones_de_pago_de_retencion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"pago_id" uuid NOT NULL,
	"linea_de_recibo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"beneficiario_acreditado_id" uuid NOT NULL,
	"autorizacion_id" uuid,
	"monto" numeric(14, 2) NOT NULL,
	"en_disputa_al_pagar" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_retencion_monto_positivo" CHECK ("planilla"."renglones_de_pago_de_retencion"."monto" > 0),
	CONSTRAINT "renglones_de_retencion_disputa_no_negativa" CHECK ("planilla"."renglones_de_pago_de_retencion"."en_disputa_al_pagar" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_tipo_valido";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_con_resolucion";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_cambio_segun_el_tipo";--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" DROP CONSTRAINT "ordenes_de_embargo_entrega_valida";--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" DROP CONSTRAINT "ordenes_de_embargo_completa";--> statement-breakpoint
ALTER TABLE "planilla"."resoluciones_de_embargos" DROP CONSTRAINT "resoluciones_levantamiento_con_firmeza";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "entrega_vista" text;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "receptor_visto" text;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "cuenta_vista" text;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "beneficiario_visto_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "receptor_fijado_por_visto" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "documento_revisado" boolean;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "resolucion_de_cierre_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD COLUMN "receptor_autorizado_por" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ADD CONSTRAINT "pagos_de_retenciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ADD CONSTRAINT "pagos_de_retenciones_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ADD CONSTRAINT "pagos_de_retenciones_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ADD CONSTRAINT "pagos_de_retenciones_beneficiario_fk" FOREIGN KEY ("beneficiario_tercero_id","cuenta_id") REFERENCES "terceros"."terceros"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_retenciones" ADD CONSTRAINT "pagos_de_retenciones_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ADD CONSTRAINT "renglones_de_pago_de_retencion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ADD CONSTRAINT "renglones_de_retencion_pago_fk" FOREIGN KEY ("pago_id","empresa_id") REFERENCES "planilla"."pagos_de_retenciones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ADD CONSTRAINT "renglones_de_retencion_linea_fk" FOREIGN KEY ("linea_de_recibo_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."lineas_de_recibo"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ADD CONSTRAINT "renglones_de_retencion_descuento_fk" FOREIGN KEY ("descuento_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."renglones_de_pago_de_retencion" ADD CONSTRAINT "renglones_de_retencion_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "planilla"."autorizaciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pagos_de_retenciones_estado_idx" ON "planilla"."pagos_de_retenciones" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "pagos_de_retenciones_beneficiario_idx" ON "planilla"."pagos_de_retenciones" USING btree ("beneficiario_tercero_id");--> statement-breakpoint
CREATE INDEX "pagos_de_retenciones_descuento_idx" ON "planilla"."pagos_de_retenciones" USING btree ("descuento_id") WHERE "planilla"."pagos_de_retenciones"."descuento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_retenciones_movimiento_unico" ON "planilla"."pagos_de_retenciones" USING btree ("movimiento_id") WHERE "planilla"."pagos_de_retenciones"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "renglones_de_retencion_linea_unico" ON "planilla"."renglones_de_pago_de_retencion" USING btree ("pago_id","linea_de_recibo_id") WHERE "planilla"."renglones_de_pago_de_retencion"."autorizacion_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "renglones_de_retencion_autorizacion_unico" ON "planilla"."renglones_de_pago_de_retencion" USING btree ("pago_id","autorizacion_id") WHERE "planilla"."renglones_de_pago_de_retencion"."autorizacion_id" is not null;--> statement-breakpoint
CREATE INDEX "renglones_de_retencion_linea_idx" ON "planilla"."renglones_de_pago_de_retencion" USING btree ("linea_de_recibo_id");--> statement-breakpoint
CREATE INDEX "renglones_de_retencion_descuento_idx" ON "planilla"."renglones_de_pago_de_retencion" USING btree ("descuento_id");--> statement-breakpoint
CREATE INDEX "renglones_de_retencion_autorizacion_idx" ON "planilla"."renglones_de_pago_de_retencion" USING btree ("autorizacion_id") WHERE "planilla"."renglones_de_pago_de_retencion"."autorizacion_id" is not null;--> statement-breakpoint
CREATE INDEX "descuentos_resolucion_de_cierre_idx" ON "planilla"."descuentos_programados" USING btree ("resolucion_de_cierre_id") WHERE "planilla"."descuentos_programados"."resolucion_de_cierre_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_copia_al_liberar" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" = 'liberar' and "planilla"."autorizaciones_de_embargos"."estado" in ('autorizada', 'sin_efecto') then "planilla"."autorizaciones_de_embargos"."entrega_vista" is not null and "planilla"."autorizaciones_de_embargos"."receptor_visto" is not null
          and "planilla"."autorizaciones_de_embargos"."beneficiario_visto_id" is not null and "planilla"."autorizaciones_de_embargos"."receptor_fijado_por_visto" is not null
          and coalesce("planilla"."autorizaciones_de_embargos"."entrega_vista" in ('al_beneficiario', 'a_una_cuenta', 'al_juzgado'), false)
          and ("planilla"."autorizaciones_de_embargos"."cuenta_vista" is not null) = coalesce("planilla"."autorizaciones_de_embargos"."entrega_vista" = 'a_una_cuenta', false)
        else num_nonnulls("planilla"."autorizaciones_de_embargos"."entrega_vista", "planilla"."autorizaciones_de_embargos"."receptor_visto", "planilla"."autorizaciones_de_embargos"."cuenta_vista", "planilla"."autorizaciones_de_embargos"."beneficiario_visto_id",
          "planilla"."autorizaciones_de_embargos"."receptor_fijado_por_visto") = 0 end);--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_documento_revisado" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'terminar_por_error')
          then case when "planilla"."autorizaciones_de_embargos"."estado" in ('autorizada', 'sin_efecto') then coalesce("planilla"."autorizaciones_de_embargos"."documento_revisado", false) else "planilla"."autorizaciones_de_embargos"."documento_revisado" is null end
        when "planilla"."autorizaciones_de_embargos"."tipo" = 'cambiar_entrega' then coalesce("planilla"."autorizaciones_de_embargos"."documento_revisado", true)
        else "planilla"."autorizaciones_de_embargos"."documento_revisado" is null end);--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_tipo_valido" CHECK ("planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'devolver', 'cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados', 'corregir_alcance', 'corregir_lo_que_pide', 'alta_anterior', 'terminar', 'anular', 'quitar_autorizacion', 'terminar_por_error'));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_con_resolucion" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" not in ('liberar', 'devolver', 'terminar') or "planilla"."autorizaciones_de_embargos"."resolucion_id" is not null)
        and ("planilla"."autorizaciones_de_embargos"."tipo" <> 'terminar_por_error' or "planilla"."autorizaciones_de_embargos"."resolucion_id" is null));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_cambio_segun_el_tipo" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados',
          'corregir_alcance', 'corregir_lo_que_pide', 'terminar', 'terminar_por_error') then "planilla"."autorizaciones_de_embargos"."cambio" is not null
        when "planilla"."autorizaciones_de_embargos"."tipo" = 'anular' then true else "planilla"."autorizaciones_de_embargos"."cambio" is null end);--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_resolucion_de_cierre" CHECK ("planilla"."descuentos_programados"."resolucion_de_cierre_id" is null or ("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun')
      and "planilla"."descuentos_programados"."estado" = 'terminado' and coalesce("planilla"."descuentos_programados"."causa_del_cierre" = 'manual', false)));--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD CONSTRAINT "ordenes_de_embargo_sin_receptor_si_no_lo_dice" CHECK (not coalesce("planilla"."ordenes_de_embargo"."entrega_ordenada" = 'no_lo_dice', false) or "planilla"."ordenes_de_embargo"."receptor_ordenado" is null);--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD CONSTRAINT "ordenes_de_embargo_entrega_valida" CHECK ("planilla"."ordenes_de_embargo"."entrega_ordenada" in ('al_beneficiario', 'a_una_cuenta', 'al_juzgado', 'no_lo_dice'));--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD CONSTRAINT "ordenes_de_embargo_completa" CHECK ("planilla"."ordenes_de_embargo"."por_completar" or (("planilla"."ordenes_de_embargo"."oficio_numero" is not null or "planilla"."ordenes_de_embargo"."oficio_sin_numero") and "planilla"."ordenes_de_embargo"."oficio_fecha" is not null
      and "planilla"."ordenes_de_embargo"."recibida_por" is not null and "planilla"."ordenes_de_embargo"."entrega_ordenada" is not null
      and ("planilla"."ordenes_de_embargo"."entrega_ordenada" = 'no_lo_dice' or "planilla"."ordenes_de_embargo"."receptor_ordenado" is not null)));--> statement-breakpoint
ALTER TABLE "planilla"."resoluciones_de_embargos" ADD CONSTRAINT "resoluciones_firmeza_segun_el_tipo" CHECK (case when "planilla"."resoluciones_de_embargos"."tipo" = 'levantamiento' then "planilla"."resoluciones_de_embargos"."firmeza" is not null
        when "planilla"."resoluciones_de_embargos"."tipo" = 'sobre_lo_retenido' then true else "planilla"."resoluciones_de_embargos"."firmeza" is null end);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."pagos_de_retenciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."pagos_de_retenciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."pagos_de_retenciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."renglones_de_pago_de_retencion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."renglones_de_pago_de_retencion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."renglones_de_pago_de_retencion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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