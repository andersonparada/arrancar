CREATE TABLE "planilla"."entregas_de_anticipos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"forma" text NOT NULL,
	"retiro_id" uuid,
	"monto" numeric(14, 2) NOT NULL,
	"entregado_en" timestamp with time zone,
	"entregado_por" uuid,
	"constancia" text,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "entregas_de_anticipos_forma_valida" CHECK ("planilla"."entregas_de_anticipos"."forma" in ('efectivo_sin_banco', 'efectivo_de_retiro')),
	CONSTRAINT "entregas_de_anticipos_retiro_segun_la_forma" CHECK (("planilla"."entregas_de_anticipos"."forma" = 'efectivo_de_retiro') = ("planilla"."entregas_de_anticipos"."retiro_id" is not null)),
	CONSTRAINT "entregas_de_anticipos_constancia_valida" CHECK ("planilla"."entregas_de_anticipos"."constancia" is null or "planilla"."entregas_de_anticipos"."constancia" in ('firma', 'huella')),
	CONSTRAINT "entregas_de_anticipos_entrega_completa" CHECK (("planilla"."entregas_de_anticipos"."entregado_en" is null) = ("planilla"."entregas_de_anticipos"."constancia" is null) and ("planilla"."entregas_de_anticipos"."entregado_en" is null) = ("planilla"."entregas_de_anticipos"."entregado_por" is null)),
	CONSTRAINT "entregas_de_anticipos_sin_banco_entregada" CHECK ("planilla"."entregas_de_anticipos"."forma" <> 'efectivo_sin_banco' or "planilla"."entregas_de_anticipos"."entregado_en" is not null),
	CONSTRAINT "entregas_de_anticipos_monto_positivo" CHECK ("planilla"."entregas_de_anticipos"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" DROP CONSTRAINT "abonos_tipo_y_forma";--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" DROP CONSTRAINT "abonos_forma_completa";--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" DROP CONSTRAINT "abonos_estado_y_anulacion";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_pago_de_anticipo";--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD COLUMN "pagado_por" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD COLUMN "fecha_de_pago" date;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD COLUMN "estado" text DEFAULT 'vigente' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD COLUMN "fecha_de_anulacion" date;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD COLUMN "motivo_de_anulacion" text;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD COLUMN "anulada_por" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD COLUMN "anulada_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "anulado_por_error" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "dinero_de_la_caja" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "corregido_en_descuento_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_entregado_por_usuarios_id_fk" FOREIGN KEY ("entregado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."entregas_de_anticipos" ADD CONSTRAINT "entregas_de_anticipos_retiro_fk" FOREIGN KEY ("retiro_id","empresa_id") REFERENCES "planilla"."retiros_de_efectivo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "entregas_de_anticipos_vigente_unico" ON "planilla"."entregas_de_anticipos" USING btree ("descuento_id") WHERE "planilla"."entregas_de_anticipos"."vigente";--> statement-breakpoint
CREATE INDEX "entregas_de_anticipos_descuento_idx" ON "planilla"."entregas_de_anticipos" USING btree ("descuento_id");--> statement-breakpoint
CREATE INDEX "entregas_de_anticipos_retiro_idx" ON "planilla"."entregas_de_anticipos" USING btree ("retiro_id") WHERE "planilla"."entregas_de_anticipos"."retiro_id" is not null;--> statement-breakpoint
CREATE INDEX "entregas_de_anticipos_entregado_por_idx" ON "planilla"."entregas_de_anticipos" USING btree ("entregado_por") WHERE "planilla"."entregas_de_anticipos"."entregado_por" is not null;--> statement-breakpoint
CREATE INDEX "entregas_de_anticipos_fecha_idx" ON "planilla"."entregas_de_anticipos" USING btree ("empresa_id","entregado_en") WHERE "planilla"."entregas_de_anticipos"."entregado_en" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_y_reintegros_pagado_por_usuarios_id_fk" FOREIGN KEY ("pagado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD CONSTRAINT "condonaciones_anulada_por_usuarios_id_fk" FOREIGN KEY ("anulada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_corregido_en_fk" FOREIGN KEY ("corregido_en_descuento_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abonos_por_pagar_idx" ON "planilla"."abonos_y_reintegros" USING btree ("empresa_id","fecha") WHERE "planilla"."abonos_y_reintegros"."estado" = 'por_pagar';--> statement-breakpoint
CREATE INDEX "descuentos_fecha_de_pago_idx" ON "planilla"."descuentos_programados" USING btree ("empresa_id","fecha_de_pago") WHERE "planilla"."descuentos_programados"."fecha_de_pago" is not null;--> statement-breakpoint
CREATE INDEX "descuentos_documento_idx" ON "planilla"."descuentos_programados" USING btree ("empresa_id","clase",lower(regexp_replace("constancia_numero", '\s+', '', 'g'))) WHERE "planilla"."descuentos_programados"."constancia_numero" is not null and "planilla"."descuentos_programados"."estado" <> 'anulado';--> statement-breakpoint
CREATE UNIQUE INDEX "descuentos_corregido_en_unico" ON "planilla"."descuentos_programados" USING btree ("corregido_en_descuento_id") WHERE "planilla"."descuentos_programados"."corregido_en_descuento_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_por_pagar_por_banco" CHECK (("planilla"."abonos_y_reintegros"."estado" <> 'por_pagar' or "planilla"."abonos_y_reintegros"."forma" = 'por_banco')
        and ("planilla"."abonos_y_reintegros"."forma" <> 'por_banco' or "planilla"."abonos_y_reintegros"."estado" in ('por_pagar', 'anulado')));--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_pago_del_reintegro" CHECK (("planilla"."abonos_y_reintegros"."pagado_por" is null) = ("planilla"."abonos_y_reintegros"."fecha_de_pago" is null)
        and ("planilla"."abonos_y_reintegros"."fecha_de_pago" is null or ("planilla"."abonos_y_reintegros"."tipo" = 'reintegro' and "planilla"."abonos_y_reintegros"."forma" in ('transferencia', 'cheque'))));--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_tipo_y_forma" CHECK (("planilla"."abonos_y_reintegros"."tipo" = 'abono' and "planilla"."abonos_y_reintegros"."forma" in ('efectivo', 'deposito'))
        or ("planilla"."abonos_y_reintegros"."tipo" = 'reintegro' and "planilla"."abonos_y_reintegros"."forma" in ('en_planilla', 'transferencia', 'cheque', 'por_banco')));--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_forma_completa" CHECK (("planilla"."abonos_y_reintegros"."forma" = 'efectivo' and "planilla"."abonos_y_reintegros"."recibido_por" is not null
            and char_length(trim("planilla"."abonos_y_reintegros"."recibido_por")) between 3 and 150
            and "planilla"."abonos_y_reintegros"."movimiento_id" is null and "planilla"."abonos_y_reintegros"."novedad_id" is null)
        or ("planilla"."abonos_y_reintegros"."forma" in ('deposito', 'transferencia', 'cheque') and "planilla"."abonos_y_reintegros"."movimiento_id" is not null
            and "planilla"."abonos_y_reintegros"."recibido_por" is null and "planilla"."abonos_y_reintegros"."novedad_id" is null)
        or ("planilla"."abonos_y_reintegros"."forma" = 'en_planilla' and "planilla"."abonos_y_reintegros"."novedad_id" is not null
            and "planilla"."abonos_y_reintegros"."movimiento_id" is null and "planilla"."abonos_y_reintegros"."recibido_por" is null)
        or ("planilla"."abonos_y_reintegros"."forma" = 'por_banco' and "planilla"."abonos_y_reintegros"."movimiento_id" is null and "planilla"."abonos_y_reintegros"."recibido_por" is null and "planilla"."abonos_y_reintegros"."novedad_id" is null));--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_estado_y_anulacion" CHECK (("planilla"."abonos_y_reintegros"."estado" in ('vigente', 'por_pagar') and "planilla"."abonos_y_reintegros"."fecha_de_anulacion" is null and "planilla"."abonos_y_reintegros"."motivo_de_anulacion" is null)
        or ("planilla"."abonos_y_reintegros"."estado" = 'anulado' and "planilla"."abonos_y_reintegros"."fecha_de_anulacion" is not null and "planilla"."abonos_y_reintegros"."motivo_de_anulacion" is not null
            and char_length(trim("planilla"."abonos_y_reintegros"."motivo_de_anulacion")) between 10 and 300));--> statement-breakpoint
ALTER TABLE "planilla"."condonaciones" ADD CONSTRAINT "condonaciones_estado_y_anulacion" CHECK (("planilla"."condonaciones"."estado" = 'vigente' and "planilla"."condonaciones"."fecha_de_anulacion" is null and "planilla"."condonaciones"."motivo_de_anulacion" is null
        and "planilla"."condonaciones"."anulada_por" is null and "planilla"."condonaciones"."anulada_en" is null)
      or ("planilla"."condonaciones"."estado" = 'anulada' and "planilla"."condonaciones"."fecha_de_anulacion" is not null and "planilla"."condonaciones"."anulada_por" is not null
        and "planilla"."condonaciones"."anulada_en" is not null and "planilla"."condonaciones"."motivo_de_anulacion" is not null
        and char_length(trim("planilla"."condonaciones"."motivo_de_anulacion")) between 10 and 300));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_error_solo_anulado" CHECK (not "planilla"."descuentos_programados"."anulado_por_error" or ("planilla"."descuentos_programados"."estado" = 'anulado' and "planilla"."descuentos_programados"."clase" in ('anticipo', 'deuda_con_el_patrono')));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_dinero_de_la_caja" CHECK (("planilla"."descuentos_programados"."anulado_por_error" and "planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."movimiento_id" is null
        and "planilla"."descuentos_programados"."forma_de_pago" is distinct from 'efectivo_de_retiro') = ("planilla"."descuentos_programados"."dinero_de_la_caja" is not null)
      and ("planilla"."descuentos_programados"."dinero_de_la_caja" is null or "planilla"."descuentos_programados"."dinero_de_la_caja" in ('no_salio', 'a_otra_persona')));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_corregido_a_otra_persona" CHECK (("planilla"."descuentos_programados"."dinero_de_la_caja" is not distinct from 'a_otra_persona') = ("planilla"."descuentos_programados"."corregido_en_descuento_id" is not null)
      and "planilla"."descuentos_programados"."corregido_en_descuento_id" is distinct from "planilla"."descuentos_programados"."id");--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_pago_de_anticipo" CHECK (("planilla"."descuentos_programados"."forma_de_pago" is null and "planilla"."descuentos_programados"."movimiento_id" is null and "planilla"."descuentos_programados"."pagador" is null and "planilla"."descuentos_programados"."fecha_de_pago" is null
          and "planilla"."descuentos_programados"."pagado_por" is null)
        or ("planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."fecha_de_pago" is not null
          and (("planilla"."descuentos_programados"."forma_de_pago" in ('transferencia', 'cheque') and "planilla"."descuentos_programados"."movimiento_id" is not null and "planilla"."descuentos_programados"."pagador" is null)
            or ("planilla"."descuentos_programados"."forma_de_pago" = 'efectivo_sin_banco' and "planilla"."descuentos_programados"."movimiento_id" is null and char_length(trim("planilla"."descuentos_programados"."pagador")) between 3 and 150)
            or ("planilla"."descuentos_programados"."forma_de_pago" = 'efectivo_de_retiro' and "planilla"."descuentos_programados"."movimiento_id" is null and "planilla"."descuentos_programados"."pagador" is null
              and "planilla"."descuentos_programados"."pagado_por" is not null))));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."entregas_de_anticipos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."entregas_de_anticipos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."entregas_de_anticipos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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