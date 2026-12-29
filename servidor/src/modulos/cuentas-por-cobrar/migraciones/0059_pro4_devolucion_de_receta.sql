CREATE TABLE "cuentas_por_cobrar"."insumos_devueltos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"linea_de_devolucion_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"movimiento_de_salida_id" uuid NOT NULL,
	"cantidad_base" numeric(14, 4) NOT NULL,
	"documento_de_inventario_id" uuid NOT NULL,
	"costo_al_registrar" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "insumos_devueltos_salida_unica" UNIQUE("linea_de_devolucion_id","movimiento_de_salida_id"),
	CONSTRAINT "insumos_devueltos_cantidad_positiva" CHECK ("cuentas_por_cobrar"."insumos_devueltos"."cantidad_base" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."insumos_devueltos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD COLUMN "destino_de_receta" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."insumos_devueltos" ADD CONSTRAINT "insumos_devueltos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_id_empresa_unico" UNIQUE("id","empresa_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."insumos_devueltos" ADD CONSTRAINT "insumos_devueltos_linea_fk" FOREIGN KEY ("linea_de_devolucion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."lineas_de_devolucion"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."insumos_devueltos" ADD CONSTRAINT "insumos_devueltos_documento_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "insumos_devueltos_documento_idx" ON "cuentas_por_cobrar"."insumos_devueltos" USING btree ("documento_de_inventario_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_destino_de_receta" CHECK ("cuentas_por_cobrar"."lineas_de_devolucion"."destino_de_receta" in ('no_preparado', 'perdido', 'consumido'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."insumos_devueltos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."insumos_devueltos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = insumos_devueltos.venta_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = insumos_devueltos.venta_id)));