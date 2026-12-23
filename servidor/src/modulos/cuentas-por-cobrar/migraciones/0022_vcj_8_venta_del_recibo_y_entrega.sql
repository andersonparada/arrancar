ALTER TABLE "cuentas_por_cobrar"."cobros" ADD COLUMN "venta_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD COLUMN "pago_de_venta_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD COLUMN "referencia_de_devolucion" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD COLUMN "recibio_la_devolucion" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "fecha_de_entrega" date;--> statement-breakpoint
-- Lo ya registrado: lo entregado se entregó el día de su venta y los recibos de una venta la recuerdan.
UPDATE "cuentas_por_cobrar"."ventas" SET "fecha_de_entrega" = "fecha" WHERE "entrega" = 'entregada';--> statement-breakpoint
UPDATE "cuentas_por_cobrar"."cobros" c SET "venta_id" = p."venta_id" FROM "cuentas_por_cobrar"."pagos_de_venta" p WHERE p."id" = c."pago_de_venta_id";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_venta_fk" FOREIGN KEY ("venta_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_pago_de_venta_fk" FOREIGN KEY ("pago_de_venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."pagos_de_venta"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cobros_autorizacion_de_anulacion_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("autorizacion_de_anulacion_id") WHERE "cuentas_por_cobrar"."cobros"."autorizacion_de_anulacion_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_venta_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("venta_id") WHERE "cuentas_por_cobrar"."cobros"."venta_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_caja_devolucion_de_pago_unica" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("pago_de_venta_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."pago_de_venta_id" is not null and "cuentas_por_cobrar"."movimientos_de_caja"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_caja_devolucion_de_recibo_unica" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("movimiento_relacionado_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."tipo" = 'devolucion' and "cuentas_por_cobrar"."movimientos_de_caja"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "ventas_fecha_de_entrega_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","fecha_de_entrega","clase");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_venta_con_pago" CHECK ("cuentas_por_cobrar"."cobros"."pago_de_venta_id" is null or "cuentas_por_cobrar"."cobros"."venta_id" is not null);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_venta_segun_forma" CHECK ("cuentas_por_cobrar"."cobros"."venta_id" is null or "cuentas_por_cobrar"."cobros"."forma" in ('caja', 'directo'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_pago_solo_en_devolucion" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."pago_de_venta_id" is null or "cuentas_por_cobrar"."movimientos_de_caja"."tipo" = 'devolucion');--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_devolucion_de_anulacion_firme" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."tipo" <> 'devolucion' or "cuentas_por_cobrar"."movimientos_de_caja"."estado" = 'vigente' or num_nonnulls("cuentas_por_cobrar"."movimientos_de_caja"."pago_de_venta_id", "cuentas_por_cobrar"."movimientos_de_caja"."movimiento_relacionado_id") = 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_referencia_de_devolucion_larga" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."referencia_de_devolucion" is null or char_length(btrim("cuentas_por_cobrar"."pagos_de_venta"."referencia_de_devolucion")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_recibio_la_devolucion_largo" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."recibio_la_devolucion" is null or char_length(btrim("cuentas_por_cobrar"."pagos_de_venta"."recibio_la_devolucion")) between 1 and 100);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_devolucion_solo_de_la_directa" CHECK (num_nonnulls("cuentas_por_cobrar"."pagos_de_venta"."referencia_de_devolucion", "cuentas_por_cobrar"."pagos_de_venta"."recibio_la_devolucion") = 0 or ("cuentas_por_cobrar"."pagos_de_venta"."clase_de_caja" = 'directa' and not "cuentas_por_cobrar"."pagos_de_venta"."vigente"));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_fecha_de_entrega_de_lo_entregado" CHECK (("cuentas_por_cobrar"."ventas"."entrega" = 'entregada') = ("cuentas_por_cobrar"."ventas"."fecha_de_entrega" is not null));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_fecha_de_entrega_no_antes" CHECK ("cuentas_por_cobrar"."ventas"."fecha_de_entrega" is null or "cuentas_por_cobrar"."ventas"."fecha_de_entrega" >= "cuentas_por_cobrar"."ventas"."fecha");--> statement-breakpoint
CREATE POLICY "firma_propia" ON "cuentas_por_cobrar"."pagos_de_venta" AS RESTRICTIVE FOR INSERT TO "arrancar_app" WITH CHECK (creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "firma_propia" ON "cuentas_por_cobrar"."retenciones_de_venta" AS RESTRICTIVE FOR INSERT TO "arrancar_app" WITH CHECK (creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid));--> statement-breakpoint
ALTER POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."lineas_de_venta" TO arrancar_app USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (exists (select 1 from cuentas_por_cobrar.ventas v where v.id = lineas_de_venta.venta_id and v.clase_de_caja = 'directa'))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (exists (select 1 from cuentas_por_cobrar.ventas v where v.id = lineas_de_venta.venta_id and v.clase_de_caja = 'directa')));--> statement-breakpoint
ALTER POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."pagos_de_venta" TO arrancar_app USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = pagos_de_venta.venta_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = pagos_de_venta.venta_id)));--> statement-breakpoint
ALTER POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."retenciones_de_venta" TO arrancar_app USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = retenciones_de_venta.venta_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = retenciones_de_venta.venta_id)));