CREATE TABLE "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"origen" text NOT NULL,
	"origen_id" uuid NOT NULL,
	"tipo_dte" text NOT NULL,
	"solicitud_id" uuid NOT NULL,
	"certificacion_id" uuid NOT NULL,
	"documento_de_libro_id" uuid NOT NULL,
	"sin_rebajar_en" timestamp with time zone,
	"decision" text,
	"motivo" text,
	"decidida_por" uuid,
	"decidida_en" timestamp with time zone,
	"autorizador_id" uuid,
	"nueva_solicitud_id" uuid,
	"nueva_certificacion_id" uuid,
	"error_de_la_nueva" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "notas_rechazadas_solicitud_unica" UNIQUE("empresa_id","solicitud_id"),
	CONSTRAINT "notas_rechazadas_origen_valido" CHECK ("cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."origen" in ('nota_de_venta', 'devolucion')),
	CONSTRAINT "notas_rechazadas_decision_valida" CHECK ("cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."decision" is null or "cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."decision" in ('mantener', 'volver_a_cobrar', 'sin_efecto')),
	CONSTRAINT "notas_rechazadas_decision_con_motivo" CHECK (num_nonnulls("cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."decision", "cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."motivo", "cuentas_por_cobrar"."notas_rechazadas_por_la_sat"."decidida_en") in (0, 3))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" DROP CONSTRAINT "autorizaciones_de_caja_accion_valida";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" ADD CONSTRAINT "notas_rechazadas_por_la_sat_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" ADD CONSTRAINT "notas_rechazadas_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" ADD CONSTRAINT "notas_rechazadas_nueva_certificacion_fk" FOREIGN KEY ("nueva_certificacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notas_rechazadas_origen_idx" ON "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" USING btree ("empresa_id","origen_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_accion_valida" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."accion" in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion', 'anular_cobro_directo', 'cobro_directo_sobre_tope', 'devolver_saldo_directo', 'apagar_funcion', 'retrofechar_a_anio_cerrado', 'vender_lote_vencido', 'devolver_con_aprobacion', 'corregir_deposito', 'devolver_venta', 'anular_devolucion_de_venta', 'cerrar_sin_factura', 'rebajar_venta'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."notas_rechazadas_por_la_sat" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);