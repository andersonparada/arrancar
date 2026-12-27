CREATE TABLE "planilla"."lineas_de_devolucion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"autorizacion_id" uuid NOT NULL,
	"linea_de_recibo_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"retenido" numeric(14, 2) NOT NULL,
	"correcto" numeric(14, 2) NOT NULL,
	"frenado_para_otras" numeric(14, 2) DEFAULT '0' NOT NULL,
	"rehecho" jsonb,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_devolucion_unica" UNIQUE("autorizacion_id","linea_de_recibo_id"),
	CONSTRAINT "lineas_de_devolucion_montos" CHECK ("planilla"."lineas_de_devolucion"."monto" > 0 and "planilla"."lineas_de_devolucion"."monto" <= "planilla"."lineas_de_devolucion"."retenido" and "planilla"."lineas_de_devolucion"."correcto" >= 0 and "planilla"."lineas_de_devolucion"."frenado_para_otras" >= 0
        and "planilla"."lineas_de_devolucion"."monto" + "planilla"."lineas_de_devolucion"."correcto" + "planilla"."lineas_de_devolucion"."frenado_para_otras" <= "planilla"."lineas_de_devolucion"."retenido")
);
--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_devolucion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" DROP CONSTRAINT "abonos_tipo_y_forma";--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" DROP CONSTRAINT "abonos_pago_del_reintegro";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_tipo_valido";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_con_resolucion";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_monto_segun_el_tipo";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_cambio_segun_el_tipo";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" DROP CONSTRAINT "autorizaciones_documento_revisado";--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "causa" text;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD COLUMN "documento_de_respaldo" text;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "planilla"."autorizaciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_linea_idx" ON "planilla"."lineas_de_devolucion" USING btree ("linea_de_recibo_id");--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_descuento_idx" ON "planilla"."lineas_de_devolucion" USING btree ("descuento_id");--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_tipo_y_forma" CHECK (("planilla"."abonos_y_reintegros"."tipo" = 'abono' and "planilla"."abonos_y_reintegros"."forma" in ('efectivo', 'deposito'))
        or ("planilla"."abonos_y_reintegros"."tipo" = 'reintegro' and "planilla"."abonos_y_reintegros"."forma" in ('en_planilla', 'transferencia', 'cheque', 'por_banco', 'efectivo')));--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_pago_del_reintegro" CHECK (("planilla"."abonos_y_reintegros"."pagado_por" is null) = ("planilla"."abonos_y_reintegros"."fecha_de_pago" is null)
        and ("planilla"."abonos_y_reintegros"."fecha_de_pago" is null or ("planilla"."abonos_y_reintegros"."tipo" = 'reintegro' and "planilla"."abonos_y_reintegros"."forma" in ('transferencia', 'cheque', 'efectivo'))));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_causa_al_devolver_de_mas" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" = 'devolver_de_mas') = ("planilla"."autorizaciones_de_embargos"."causa" is not null)
        and ("planilla"."autorizaciones_de_embargos"."causa" is null or "planilla"."autorizaciones_de_embargos"."causa" in ('sobre_el_limite', 'sobre_lo_ordenado', 'fuente_no_embargable', 'error_de_registro', 'tras_el_cese')));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_documento_de_respaldo" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('devolver_de_mas', 'corregir_clase') then coalesce(char_length(trim("planilla"."autorizaciones_de_embargos"."documento_de_respaldo")) between 3 and 150, false)
        when "planilla"."autorizaciones_de_embargos"."tipo" = 'corregir_lo_que_pide' then "planilla"."autorizaciones_de_embargos"."documento_de_respaldo" is null or coalesce(char_length(trim("planilla"."autorizaciones_de_embargos"."documento_de_respaldo")) between 3 and 150, false)
        else "planilla"."autorizaciones_de_embargos"."documento_de_respaldo" is null end);--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_tipo_valido" CHECK ("planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'reasignar', 'devolver', 'cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados', 'corregir_alcance', 'corregir_lo_que_pide', 'alta_anterior', 'terminar', 'anular', 'quitar_autorizacion', 'terminar_por_error', 'corregir_clase', 'devolver_de_mas'));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_con_resolucion" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" not in ('liberar', 'reasignar', 'devolver', 'terminar') or "planilla"."autorizaciones_de_embargos"."resolucion_id" is not null)
        and ("planilla"."autorizaciones_de_embargos"."tipo" <> 'terminar_por_error' or "planilla"."autorizaciones_de_embargos"."resolucion_id" is null)
        and ("planilla"."autorizaciones_de_embargos"."tipo" <> 'devolver_de_mas' or ("planilla"."autorizaciones_de_embargos"."resolucion_id" is not null) = coalesce("planilla"."autorizaciones_de_embargos"."causa" = 'tras_el_cese', false)));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_monto_segun_el_tipo" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'reasignar', 'devolver', 'devolver_de_mas')) = ("planilla"."autorizaciones_de_embargos"."monto" is not null)
        and ("planilla"."autorizaciones_de_embargos"."monto" is null or "planilla"."autorizaciones_de_embargos"."monto" > 0));--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_cambio_segun_el_tipo" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados',
          'corregir_alcance', 'corregir_lo_que_pide', 'corregir_clase', 'terminar', 'terminar_por_error') then "planilla"."autorizaciones_de_embargos"."cambio" is not null
        when "planilla"."autorizaciones_de_embargos"."tipo" = 'anular' then true else "planilla"."autorizaciones_de_embargos"."cambio" is null end);--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_documento_revisado" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'reasignar', 'terminar_por_error', 'devolver_de_mas', 'corregir_clase')
          then case when "planilla"."autorizaciones_de_embargos"."estado" in ('autorizada', 'sin_efecto') then coalesce("planilla"."autorizaciones_de_embargos"."documento_revisado", false) else "planilla"."autorizaciones_de_embargos"."documento_revisado" is null end
        when "planilla"."autorizaciones_de_embargos"."tipo" in ('cambiar_entrega', 'corregir_lo_que_pide') then coalesce("planilla"."autorizaciones_de_embargos"."documento_revisado", true)
        else "planilla"."autorizaciones_de_embargos"."documento_revisado" is null end);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."lineas_de_devolucion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."lineas_de_devolucion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."lineas_de_devolucion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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