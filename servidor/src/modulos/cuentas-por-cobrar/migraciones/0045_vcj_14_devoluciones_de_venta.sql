CREATE TABLE "cuentas_por_cobrar"."devoluciones_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"turno_id" uuid,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"clase" text NOT NULL,
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"a_la_deuda" numeric(14, 2) NOT NULL,
	"entregado" numeric(14, 2) NOT NULL,
	"a_favor" numeric(14, 2) NOT NULL,
	"medio_id" uuid,
	"devuelto_con" text,
	"referencia" text,
	"recibido_por" text,
	"motivo" text NOT NULL,
	"certificacion_id" uuid,
	"origen_de_certificacion" text GENERATED ALWAYS AS ('devolucion') STORED,
	"autorizacion_id" uuid,
	"autorizacion_de_anulacion_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "devoluciones_de_venta_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "devoluciones_de_venta_id_venta_unico" UNIQUE("id","venta_id","caja_id","empresa_id"),
	CONSTRAINT "devoluciones_de_venta_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "devoluciones_de_venta_idempotencia_unica" UNIQUE("empresa_id","clave_de_idempotencia"),
	CONSTRAINT "devoluciones_de_venta_clase_valida" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."clase" in ('formal', 'control')),
	CONSTRAINT "devoluciones_de_venta_total_positivo" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."total" > 0),
	CONSTRAINT "devoluciones_de_venta_reparto" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."a_la_deuda" >= 0 and "cuentas_por_cobrar"."devoluciones_de_venta"."entregado" >= 0 and "cuentas_por_cobrar"."devoluciones_de_venta"."a_favor" >= 0 and "cuentas_por_cobrar"."devoluciones_de_venta"."total" = "cuentas_por_cobrar"."devoluciones_de_venta"."a_la_deuda" + "cuentas_por_cobrar"."devoluciones_de_venta"."entregado" + "cuentas_por_cobrar"."devoluciones_de_venta"."a_favor"),
	CONSTRAINT "devoluciones_de_venta_formal_con_nota" CHECK (("cuentas_por_cobrar"."devoluciones_de_venta"."clase" = 'formal') = ("cuentas_por_cobrar"."devoluciones_de_venta"."certificacion_id" is not null)),
	CONSTRAINT "devoluciones_de_venta_entrega_con_datos" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."entregado" = 0 or ("cuentas_por_cobrar"."devoluciones_de_venta"."medio_id" is not null and "cuentas_por_cobrar"."devoluciones_de_venta"."recibido_por" is not null)),
	CONSTRAINT "devoluciones_de_venta_estado_valido" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "devoluciones_de_venta_fecha_de_anulacion" CHECK (("cuentas_por_cobrar"."devoluciones_de_venta"."estado" = 'anulada') = ("cuentas_por_cobrar"."devoluciones_de_venta"."fecha_de_anulacion" is not null)),
	CONSTRAINT "devoluciones_de_venta_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."devoluciones_de_venta"."motivo")) between 1 and 300),
	CONSTRAINT "devoluciones_de_venta_referencia_larga" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones_de_venta"."referencia")) between 1 and 60),
	CONSTRAINT "devoluciones_de_venta_recibido_por_largo" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."recibido_por" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones_de_venta"."recibido_por")) between 1 and 150),
	CONSTRAINT "devoluciones_de_venta_anulacion_completa" CHECK (("cuentas_por_cobrar"."devoluciones_de_venta"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."devoluciones_de_venta"."anulado_en", "cuentas_por_cobrar"."devoluciones_de_venta"."anulado_por", "cuentas_por_cobrar"."devoluciones_de_venta"."motivo_de_anulacion") = 3)),
	CONSTRAINT "devoluciones_de_venta_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."devoluciones_de_venta"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones_de_venta"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."lineas_de_devolucion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"devolucion_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"linea_de_venta_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"movimiento_de_salida_id" uuid,
	"documento_de_inventario_id" uuid,
	"costo_al_registrar" numeric(14, 2),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_devolucion_fila_unica" UNIQUE NULLS NOT DISTINCT("devolucion_id","linea_de_venta_id","movimiento_de_salida_id"),
	CONSTRAINT "lineas_de_devolucion_cantidad_positiva" CHECK ("cuentas_por_cobrar"."lineas_de_devolucion"."cantidad" > 0),
	CONSTRAINT "lineas_de_devolucion_monto_no_negativo" CHECK ("cuentas_por_cobrar"."lineas_de_devolucion"."monto" >= 0),
	CONSTRAINT "lineas_de_devolucion_kardex_completo" CHECK (num_nonnulls("cuentas_por_cobrar"."lineas_de_devolucion"."movimiento_de_salida_id", "cuentas_por_cobrar"."lineas_de_devolucion"."documento_de_inventario_id", "cuentas_por_cobrar"."lineas_de_devolucion"."costo_al_registrar") in (0, 3))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" DROP CONSTRAINT "autorizaciones_de_caja_accion_valida";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_origen_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_tipo_dte_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_descartada_solo_transcrita";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" DROP CONSTRAINT "documentos_origen_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "devolucion_de_venta_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "movimiento_de_caja_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD COLUMN "devolucion_de_venta_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD COLUMN "devolucion_de_venta_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_venta_fk" FOREIGN KEY ("venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_turno_fk" FOREIGN KEY ("turno_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."turnos"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_medio_fk" FOREIGN KEY ("medio_id","empresa_id") REFERENCES "cuentas_por_cobrar"."medios_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id","origen_de_certificacion") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id","origen") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_venta" ADD CONSTRAINT "devoluciones_de_venta_autorizacion_de_anulacion_fk" FOREIGN KEY ("autorizacion_de_anulacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_devolucion_fk" FOREIGN KEY ("devolucion_id","venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."devoluciones_de_venta"("id","venta_id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_id_venta_unico" UNIQUE("id","venta_id","empresa_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_linea_fk" FOREIGN KEY ("linea_de_venta_id","venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."lineas_de_venta"("id","venta_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_devolucion" ADD CONSTRAINT "lineas_de_devolucion_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "devoluciones_de_venta_certificacion_unica" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("certificacion_id") WHERE "cuentas_por_cobrar"."devoluciones_de_venta"."certificacion_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_venta_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_fecha_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_turno_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("turno_id") WHERE "cuentas_por_cobrar"."devoluciones_de_venta"."turno_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_medio_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("medio_id") WHERE "cuentas_por_cobrar"."devoluciones_de_venta"."medio_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_autorizacion_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("autorizacion_id") WHERE "cuentas_por_cobrar"."devoluciones_de_venta"."autorizacion_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_venta_autorizacion_de_anulacion_idx" ON "cuentas_por_cobrar"."devoluciones_de_venta" USING btree ("autorizacion_de_anulacion_id") WHERE "cuentas_por_cobrar"."devoluciones_de_venta"."autorizacion_de_anulacion_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_linea_idx" ON "cuentas_por_cobrar"."lineas_de_devolucion" USING btree ("linea_de_venta_id");--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_venta_idx" ON "cuentas_por_cobrar"."lineas_de_devolucion" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_movimiento_idx" ON "cuentas_por_cobrar"."lineas_de_devolucion" USING btree ("movimiento_de_salida_id") WHERE "cuentas_por_cobrar"."lineas_de_devolucion"."movimiento_de_salida_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_devolucion_documento_idx" ON "cuentas_por_cobrar"."lineas_de_devolucion" USING btree ("documento_de_inventario_id") WHERE "cuentas_por_cobrar"."lineas_de_devolucion"."documento_de_inventario_id" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_devolucion_de_venta_fk" FOREIGN KEY ("devolucion_de_venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."devoluciones_de_venta"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_movimiento_de_caja_fk" FOREIGN KEY ("movimiento_de_caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."movimientos_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_devolucion_de_venta_fk" FOREIGN KEY ("devolucion_de_venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."devoluciones_de_venta"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_devolucion_de_venta_fk" FOREIGN KEY ("devolucion_de_venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."devoluciones_de_venta"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "devoluciones_devolucion_de_venta_idx" ON "cuentas_por_cobrar"."devoluciones" USING btree ("devolucion_de_venta_id") WHERE "cuentas_por_cobrar"."devoluciones"."devolucion_de_venta_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_movimiento_de_caja_idx" ON "cuentas_por_cobrar"."devoluciones" USING btree ("movimiento_de_caja_id") WHERE "cuentas_por_cobrar"."devoluciones"."movimiento_de_caja_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_devolucion_de_venta_unico" ON "cuentas_por_cobrar"."documentos" USING btree ("devolucion_de_venta_id") WHERE "cuentas_por_cobrar"."documentos"."estado" = 'vigente' and "cuentas_por_cobrar"."documentos"."devolucion_de_venta_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_caja_devolucion_de_venta_unica" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("devolucion_de_venta_id","medio_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."devolucion_de_venta_id" is not null and "cuentas_por_cobrar"."movimientos_de_caja"."estado" = 'vigente';--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_accion_valida" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."accion" in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion', 'anular_cobro_directo', 'cobro_directo_sobre_tope', 'devolver_saldo_directo', 'apagar_funcion', 'retrofechar_a_anio_cerrado', 'vender_lote_vencido', 'devolver_con_aprobacion', 'corregir_deposito', 'devolver_venta', 'anular_devolucion_de_venta'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_devolucion_solo_transcrita" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."origen" <> 'devolucion' or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'transcripcion');--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_nota_solo_en_devolucion" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."origen" = 'devolucion') = ("cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('NCRE', 'NABN')));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_origen_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."origen" in ('venta_formal', 'venta_de_control', 'regularizacion', 'devolucion'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_tipo_dte_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI', 'NCRE', 'NABN'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_descartada_solo_transcrita" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."descartada_en" is null or ("cuentas_por_cobrar"."certificaciones_fel"."medio" = 'transcripcion' and "cuentas_por_cobrar"."certificaciones_fel"."origen" in ('venta_formal', 'devolucion') and "cuentas_por_cobrar"."certificaciones_fel"."estado_sat" = 'vigente'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_rebaja_de_devolucion" CHECK (("cuentas_por_cobrar"."documentos"."origen" = 'devolucion_de_venta') = ("cuentas_por_cobrar"."documentos"."devolucion_de_venta_id" is not null)
      and ("cuentas_por_cobrar"."documentos"."origen" = 'devolucion_de_venta') = ("cuentas_por_cobrar"."documentos"."tipo" = 'rebaja_interna')
      and ("cuentas_por_cobrar"."documentos"."origen" <> 'devolucion_de_venta' or "cuentas_por_cobrar"."documentos"."clase" = 'abono'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_origen_valido" CHECK ("cuentas_por_cobrar"."documentos"."origen" in ('libro_de_ventas', 'saldo_inicial', 'venta_de_control', 'sin_auxiliar', 'cheque_rechazado', 'devolucion_de_venta'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_devolucion_de_venta_sola" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."devolucion_de_venta_id" is null or ("cuentas_por_cobrar"."movimientos_de_caja"."tipo" = 'devolucion' and num_nonnulls("cuentas_por_cobrar"."movimientos_de_caja"."pago_de_venta_id", "cuentas_por_cobrar"."movimientos_de_caja"."movimiento_relacionado_id") = 0));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."devoluciones_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."devoluciones_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = devoluciones_de_venta.venta_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = devoluciones_de_venta.venta_id)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."lineas_de_devolucion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."lineas_de_devolucion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = lineas_de_devolucion.venta_id))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = lineas_de_devolucion.venta_id)));