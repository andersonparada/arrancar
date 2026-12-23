CREATE TABLE "cuentas_por_cobrar"."lotes_de_linea_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"linea_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lotes_de_linea_de_venta_unico" UNIQUE("linea_id","lote_id"),
	CONSTRAINT "lotes_de_linea_de_venta_cantidad_positiva" CHECK ("cuentas_por_cobrar"."lotes_de_linea_de_venta"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lotes_de_linea_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" DROP CONSTRAINT "autorizaciones_de_caja_accion_valida";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" DROP CONSTRAINT "ventas_fecha_de_entrega_de_lo_entregado";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD COLUMN "menu_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD COLUMN "documento_de_inventario_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lotes_de_linea_de_venta" ADD CONSTRAINT "lotes_de_linea_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lotes_de_linea_de_venta" ADD CONSTRAINT "lotes_de_linea_de_venta_linea_fk" FOREIGN KEY ("linea_id","empresa_id") REFERENCES "cuentas_por_cobrar"."lineas_de_venta"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lotes_de_linea_de_venta" ADD CONSTRAINT "lotes_de_linea_de_venta_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lotes_de_linea_de_venta_lote_idx" ON "cuentas_por_cobrar"."lotes_de_linea_de_venta" USING btree ("lote_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_menu_fk" FOREIGN KEY ("menu_id","empresa_id") REFERENCES "cuentas_por_cobrar"."menus_del_dia"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_venta_menu_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("menu_id") WHERE "cuentas_por_cobrar"."lineas_de_venta"."menu_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_venta_documento_de_inventario_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("documento_de_inventario_id") WHERE "cuentas_por_cobrar"."lineas_de_venta"."documento_de_inventario_id" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_accion_valida" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."accion" in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion', 'anular_cobro_directo', 'cobro_directo_sobre_tope', 'devolver_saldo_directo', 'apagar_funcion', 'retrofechar_a_anio_cerrado', 'vender_lote_vencido'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_fecha_de_entrega_de_lo_entregado" CHECK (("cuentas_por_cobrar"."ventas"."entrega" = 'entregada') = ("cuentas_por_cobrar"."ventas"."fecha_de_entrega" is not null));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."lotes_de_linea_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."lotes_de_linea_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (exists (select 1 from cuentas_por_cobrar.lineas_de_venta l where l.id = linea_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (exists (select 1 from cuentas_por_cobrar.lineas_de_venta l where l.id = linea_id)));