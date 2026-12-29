CREATE TABLE "cuentas_por_cobrar"."notas_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"clase" text NOT NULL,
	"tipo_dte" text NOT NULL,
	"concepto_de_ingreso_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text NOT NULL,
	"interes" jsonb,
	"solicitud_id" uuid NOT NULL,
	"certificacion_id" uuid,
	"documento_id" uuid,
	"estado" text DEFAULT 'en_tramite' NOT NULL,
	"rechazo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "notas_de_venta_clase_valida" CHECK ("cuentas_por_cobrar"."notas_de_venta"."clase" in ('debito', 'rebaja')),
	CONSTRAINT "notas_de_venta_estado_valido" CHECK ("cuentas_por_cobrar"."notas_de_venta"."estado" in ('en_tramite', 'hecha', 'rechazada')),
	CONSTRAINT "notas_de_venta_tipo_segun_clase" CHECK (("cuentas_por_cobrar"."notas_de_venta"."clase" = 'debito') = ("cuentas_por_cobrar"."notas_de_venta"."tipo_dte" = 'NDEB')),
	CONSTRAINT "notas_de_venta_tipo_valido" CHECK ("cuentas_por_cobrar"."notas_de_venta"."tipo_dte" in ('NDEB', 'NCRE', 'NABN')),
	CONSTRAINT "notas_de_venta_monto_positivo" CHECK ("cuentas_por_cobrar"."notas_de_venta"."monto" > 0),
	CONSTRAINT "notas_de_venta_interes_solo_de_debito" CHECK ("cuentas_por_cobrar"."notas_de_venta"."interes" is null or "cuentas_por_cobrar"."notas_de_venta"."clase" = 'debito')
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_nota_segun_origen";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD CONSTRAINT "notas_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD CONSTRAINT "notas_de_venta_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD CONSTRAINT "notas_de_venta_concepto_fk" FOREIGN KEY ("concepto_de_ingreso_id","empresa_id") REFERENCES "libro_de_ventas"."conceptos_de_ingreso"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD CONSTRAINT "notas_de_venta_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notas_de_venta_una_en_tramite" ON "cuentas_por_cobrar"."notas_de_venta" USING btree ("venta_id") WHERE estado = 'en_tramite';--> statement-breakpoint
CREATE INDEX "notas_de_venta_venta_idx" ON "cuentas_por_cobrar"."notas_de_venta" USING btree ("venta_id","creado_en");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_nota_segun_origen" CHECK (case "cuentas_por_cobrar"."certificaciones_fel"."origen"
      when 'devolucion' then "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('NCRE', 'NABN')
      when 'nota_de_venta' then "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('NCRE', 'NABN', 'NDEB')
      else "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" not in ('NCRE', 'NABN', 'NDEB')
    end);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."notas_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."notas_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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