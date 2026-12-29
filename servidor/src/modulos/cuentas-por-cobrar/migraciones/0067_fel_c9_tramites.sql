CREATE TABLE "cuentas_por_cobrar"."tramites_fel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"clase" text NOT NULL,
	"motivo" text NOT NULL,
	"datos" jsonb NOT NULL,
	"autorizacion_id" uuid NOT NULL,
	"solicitud_id" uuid NOT NULL,
	"estado" text DEFAULT 'en_tramite' NOT NULL,
	"por_que_falta" text,
	"fiscal_hecho_en" timestamp with time zone,
	"dinero_hecho_en" timestamp with time zone,
	"mercaderia_hecha_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "tramites_fel_clase_valida" CHECK ("cuentas_por_cobrar"."tramites_fel"."clase" in ('anular_venta', 'devolver', 'anular_devolucion', 'anulacion_extemporanea')),
	CONSTRAINT "tramites_fel_estado_valido" CHECK ("cuentas_por_cobrar"."tramites_fel"."estado" in ('en_tramite', 'esperando_confirmacion', 'por_completar', 'hecho', 'rechazado'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."tramites_fel" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."tramites_fel" ADD CONSTRAINT "tramites_fel_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."tramites_fel" ADD CONSTRAINT "tramites_fel_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."tramites_fel" ADD CONSTRAINT "tramites_fel_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "tramites_fel_uno_en_curso_por_venta" ON "cuentas_por_cobrar"."tramites_fel" USING btree ("venta_id") WHERE estado in ('en_tramite', 'esperando_confirmacion', 'por_completar');--> statement-breakpoint
CREATE INDEX "tramites_fel_venta_idx" ON "cuentas_por_cobrar"."tramites_fel" USING btree ("venta_id","creado_en");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."tramites_fel" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."tramites_fel" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa'))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa')));