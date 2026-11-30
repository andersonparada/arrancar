CREATE TABLE "cuentas_por_cobrar"."regularizacion_ventas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"regularizacion_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "regularizacion_ventas_unica" UNIQUE("regularizacion_id","venta_id"),
	CONSTRAINT "regularizacion_ventas_monto_positivo" CHECK ("cuentas_por_cobrar"."regularizacion_ventas"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizacion_ventas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."regularizaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"caja_id" uuid NOT NULL,
	"forma_id" uuid NOT NULL,
	"clase_de_forma" text DEFAULT 'formal' NOT NULL,
	"fecha" date NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"certificacion_id" uuid NOT NULL,
	"origen_de_certificacion" text DEFAULT 'regularizacion' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "regularizaciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "regularizaciones_id_caja_empresa_unico" UNIQUE("id","caja_id","empresa_id"),
	CONSTRAINT "regularizaciones_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "regularizaciones_certificacion_unica" UNIQUE("certificacion_id"),
	CONSTRAINT "regularizaciones_forma_formal" CHECK ("cuentas_por_cobrar"."regularizaciones"."clase_de_forma" = 'formal'),
	CONSTRAINT "regularizaciones_estado_valido" CHECK ("cuentas_por_cobrar"."regularizaciones"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "regularizaciones_total_positivo" CHECK ("cuentas_por_cobrar"."regularizaciones"."total" > 0),
	CONSTRAINT "regularizaciones_origen_de_certificacion_valido" CHECK ("cuentas_por_cobrar"."regularizaciones"."origen_de_certificacion" in ('regularizacion', 'venta_de_control')),
	CONSTRAINT "regularizaciones_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."regularizaciones"."estado" = 'anulada') = ("cuentas_por_cobrar"."regularizaciones"."fecha_de_anulacion" is not null)),
	CONSTRAINT "regularizaciones_anulacion_completa" CHECK (("cuentas_por_cobrar"."regularizaciones"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."regularizaciones"."anulado_en", "cuentas_por_cobrar"."regularizaciones"."anulado_por", "cuentas_por_cobrar"."regularizaciones"."motivo_de_anulacion") = 3)),
	CONSTRAINT "regularizaciones_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."regularizaciones"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."regularizaciones"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizacion_ventas" ADD CONSTRAINT "regularizacion_ventas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizacion_ventas" ADD CONSTRAINT "regularizacion_ventas_regularizacion_fk" FOREIGN KEY ("regularizacion_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."regularizaciones"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizacion_ventas" ADD CONSTRAINT "regularizacion_ventas_venta_fk" FOREIGN KEY ("venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_caja_fk" FOREIGN KEY ("caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_forma_fk" FOREIGN KEY ("forma_id","empresa_id","clase_de_forma") REFERENCES "cuentas_por_cobrar"."formas_de_venta"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id","origen_de_certificacion") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id","origen") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "regularizacion_ventas_venta_vigente_unica" ON "cuentas_por_cobrar"."regularizacion_ventas" USING btree ("venta_id") WHERE "cuentas_por_cobrar"."regularizacion_ventas"."vigente";--> statement-breakpoint
CREATE INDEX "regularizacion_ventas_venta_idx" ON "cuentas_por_cobrar"."regularizacion_ventas" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "regularizaciones_fecha_idx" ON "cuentas_por_cobrar"."regularizaciones" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "regularizaciones_caja_idx" ON "cuentas_por_cobrar"."regularizaciones" USING btree ("caja_id");--> statement-breakpoint
CREATE INDEX "regularizaciones_forma_idx" ON "cuentas_por_cobrar"."regularizaciones" USING btree ("forma_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."regularizacion_ventas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."regularizacion_ventas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."regularizaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."regularizaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));