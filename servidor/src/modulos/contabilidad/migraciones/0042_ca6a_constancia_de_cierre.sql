CREATE TABLE "contabilidad"."cierres_de_ejercicio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ejercicio" smallint NOT NULL,
	"partida_de_cierre_id" uuid,
	"partida_de_traslado_id" uuid,
	"tipo_de_persona" text,
	"regimen_iva" text,
	"regimen_isr" text,
	"destino" text NOT NULL,
	"resultado" numeric(14, 2) NOT NULL,
	"resultado_de_anteriores" numeric(14, 2) NOT NULL,
	"resultado_neto_de_la_apertura" numeric(14, 2) NOT NULL,
	"isr_registrado" numeric(14, 2) NOT NULL,
	"retiros_trasladados" numeric(14, 2) NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cierres_de_ejercicio_ejercicio_valido" CHECK ("contabilidad"."cierres_de_ejercicio"."ejercicio" between 2000 and 2999),
	CONSTRAINT "cierres_de_ejercicio_destino_valido" CHECK ("contabilidad"."cierres_de_ejercicio"."destino" in ('capital', 'resultados_acumulados')),
	CONSTRAINT "cierres_de_ejercicio_anulacion_completa" CHECK (num_nonnulls("contabilidad"."cierres_de_ejercicio"."anulado_en", "contabilidad"."cierres_de_ejercicio"."anulado_por", "contabilidad"."cierres_de_ejercicio"."motivo_de_anulacion") in (0, 3)),
	CONSTRAINT "cierres_de_ejercicio_motivo_largo" CHECK ("contabilidad"."cierres_de_ejercicio"."motivo_de_anulacion" is null or char_length(btrim("contabilidad"."cierres_de_ejercicio"."motivo_de_anulacion")) between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."cierres_de_ejercicio" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."enlaces" DROP CONSTRAINT "enlaces_rol_valido";--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" DROP CONSTRAINT "partidas_tipo_valido";--> statement-breakpoint
ALTER TABLE "contabilidad"."cierres_de_ejercicio" ADD CONSTRAINT "cierres_de_ejercicio_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."cierres_de_ejercicio" ADD CONSTRAINT "cierres_de_ejercicio_cierre_fk" FOREIGN KEY ("partida_de_cierre_id","empresa_id") REFERENCES "contabilidad"."partidas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."cierres_de_ejercicio" ADD CONSTRAINT "cierres_de_ejercicio_traslado_fk" FOREIGN KEY ("partida_de_traslado_id","empresa_id") REFERENCES "contabilidad"."partidas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cierres_de_ejercicio_cierre_idx" ON "contabilidad"."cierres_de_ejercicio" USING btree ("partida_de_cierre_id","empresa_id");--> statement-breakpoint
CREATE INDEX "cierres_de_ejercicio_traslado_idx" ON "contabilidad"."cierres_de_ejercicio" USING btree ("partida_de_traslado_id","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cierres_de_ejercicio_vigente_unico" ON "contabilidad"."cierres_de_ejercicio" USING btree ("empresa_id","ejercicio") WHERE "contabilidad"."cierres_de_ejercicio"."anulado_en" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "partidas_cierre_unico" ON "contabilidad"."partidas" USING btree ("empresa_id","ejercicio") WHERE "contabilidad"."partidas"."tipo" = 'cierre' and "contabilidad"."partidas"."estado" = 'contabilizada';--> statement-breakpoint
ALTER TABLE "contabilidad"."enlaces" ADD CONSTRAINT "enlaces_rol_valido" CHECK ("contabilidad"."enlaces"."rol" in ('proveedores', 'iva_credito_fiscal', 'iva_no_acreditable', 'retencion_por_pagar', 'gasto_por_concepto', 'documentos_por_asignar', 'puente_compras_de_activos', 'costos_manuales_de_activos', 'pagos_por_aplicar', 'saldos_por_regularizar', 'efectivo_para_pagos', 'cuenta_bancaria', 'concepto_bancario', 'isr_sobre_intereses', 'fondos_en_transito', 'apertura_por_regularizar', 'retenciones_de_apertura', 'iva_por_rectificar', 'caja_chica', 'anticipos_por_liquidar', 'cuentas_por_cobrar_a_empleados', 'perdidas_no_deducibles', 'otros_ingresos', 'puente_de_apertura', 'activo_fijo', 'depreciacion_acumulada', 'gasto_de_depreciacion', 'construcciones_en_curso', 'resultado_en_venta_de_activos', 'perdida_en_baja_de_activos', 'iva_debito_fiscal', 'cuentas_por_cobrar_otras', 'diferencial_realizado_ganancia', 'diferencial_realizado_perdida', 'diferencial_no_realizado_ganancia', 'diferencial_no_realizado_perdida', 'isr_gasto_corriente', 'isr_por_pagar', 'isr_diferido_resultado', 'isr_diferido_activo', 'isr_diferido_pasivo', 'resultado_del_ejercicio', 'resultados_acumulados', 'ajustes_de_ejercicios_anteriores', 'reserva_legal', 'cultivos_en_proceso', 'plantaciones_en_formacion', 'jornales_por_pagar', 'costos_agricolas_por_distribuir', 'perdidas_agricolas', 'variacion_de_produccion_agricola', 'costos_agricolas_no_absorbidos', 'prestaciones_por_pagar', 'cuotas_patronales_por_pagar', 'otros_ingresos_de_subproductos', 'deterioro_de_produccion_agricola', 'ingresos_por_produccion_en_formacion', 'renta_en_especie_por_pagar', 'planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion', 'mano_de_obra_por_asignar', 'sueldos_por_pagar', 'cuotas_de_seguridad_social_por_pagar', 'isr_de_asalariados_por_pagar', 'retenciones_a_terceros_por_pagar', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones', 'provision_indemnizacion', 'provision_cuotas_omitidas', 'gasto_no_deducible_de_planilla', 'efectivo_para_planilla', 'caja_general_de_planilla', 'especie_entregada_al_personal', 'ajustes_de_neto_de_planilla', 'recuperacion_de_provisiones_laborales', 'prestamos_y_deudas_de_empleados', 'cuota_laboral_asumida_por_el_patrono', 'recuperacion_de_danos', 'inventario', 'costo_de_ventas', 'puente_compras_de_inventario', 'entradas_sin_compra', 'consumo_sin_concepto', 'retiros_del_propietario', 'donaciones_y_muestras', 'faltantes_de_inventario', 'deterioro_de_inventarios', 'estimacion_de_deterioro_de_inventarios', 'clientes', 'anticipos_de_clientes', 'ingresos_por_ventas', 'valores_por_depositar', 'caja_de_ventas', 'banco_sin_modulo', 'iva_retenido_por_acreditar', 'isr_retenido_por_acreditar', 'faltantes_de_caja', 'sobrantes_de_caja', 'efectivo_en_transito_a_caja', 'salidas_por_clasificar', 'gastos_del_dinero_guardado', 'cuentas_por_cobrar_a_socios', 'cuentas_por_pagar_a_socios', 'aportes_del_propietario', 'capital_del_propietario'));--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_tipo_valido" CHECK ("contabilidad"."partidas"."tipo" in ('diario', 'ajuste', 'reclasificacion', 'apertura', 'cierre', 'correccion', 'automatica', 'traslado'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."cierres_de_ejercicio" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);