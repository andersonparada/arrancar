CREATE TABLE "libro_de_ventas"."constancias_recibidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"impuesto" text NOT NULL,
	"numero" text NOT NULL,
	"fecha" date NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"archivo_id" uuid,
	"es_el_documento" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "constancias_recibidas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "constancias_recibidas_impuesto_valido" CHECK ("libro_de_ventas"."constancias_recibidas"."impuesto" in ('iva', 'isr')),
	CONSTRAINT "constancias_recibidas_numero_largo" CHECK (char_length("libro_de_ventas"."constancias_recibidas"."numero") between 1 and 40),
	CONSTRAINT "constancias_recibidas_total_positivo" CHECK ("libro_de_ventas"."constancias_recibidas"."total" > 0),
	CONSTRAINT "constancias_recibidas_estado_valido" CHECK ("libro_de_ventas"."constancias_recibidas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "constancias_recibidas_anulacion_completa" CHECK (("libro_de_ventas"."constancias_recibidas"."estado" = 'anulada' and "libro_de_ventas"."constancias_recibidas"."anulado_en" is not null and "libro_de_ventas"."constancias_recibidas"."anulado_por" is not null and "libro_de_ventas"."constancias_recibidas"."motivo_de_anulacion" is not null)
        or ("libro_de_ventas"."constancias_recibidas"."estado" = 'vigente' and "libro_de_ventas"."constancias_recibidas"."anulado_en" is null and "libro_de_ventas"."constancias_recibidas"."anulado_por" is null and "libro_de_ventas"."constancias_recibidas"."motivo_de_anulacion" is null)),
	CONSTRAINT "constancias_recibidas_motivo_largo" CHECK ("libro_de_ventas"."constancias_recibidas"."motivo_de_anulacion" is null or char_length(btrim("libro_de_ventas"."constancias_recibidas"."motivo_de_anulacion")) between 1 and 300),
	CONSTRAINT "constancias_recibidas_documento_sin_archivo" CHECK (not "libro_de_ventas"."constancias_recibidas"."es_el_documento" or "libro_de_ventas"."constancias_recibidas"."archivo_id" is null)
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."constancias_recibidas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "libro_de_ventas"."retenciones_recibidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"documento_id" uuid,
	"cliente_id" uuid NOT NULL,
	"regla" text NOT NULL,
	"impuesto" text NOT NULL,
	"origen" text NOT NULL,
	"referencia_de_saldo_inicial" text,
	"base" numeric(14, 2) NOT NULL,
	"porcentaje" numeric(5, 2),
	"monto_propuesto" numeric(14, 2) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"monto_antes_de_notas" numeric(14, 2) NOT NULL,
	"motivo_del_ajuste" text,
	"es_indebida" boolean DEFAULT false NOT NULL,
	"constancia_id" uuid,
	"periodo_de_aplicacion" date NOT NULL,
	"descontada_en" date,
	"cobro_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "retenciones_recibidas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "retenciones_recibidas_regla_valida" CHECK ("libro_de_ventas"."retenciones_recibidas"."regla" in ('iva_exportador_agropecuario', 'iva_exportador', 'iva_contribuyente_especial', 'iva_otro_agente', 'iva_sector_publico', 'iva_pequeno_contribuyente', 'isr_opcional_simplificado', 'iva_factura_especial', 'isr_factura_especial', 'iva_tarjeta')),
	CONSTRAINT "retenciones_recibidas_origen_valido" CHECK ("libro_de_ventas"."retenciones_recibidas"."origen" in ('calculada', 'informada', 'factura_especial', 'saldo_inicial', 'liquidacion_de_tarjeta')),
	CONSTRAINT "retenciones_recibidas_impuesto_valido" CHECK ("libro_de_ventas"."retenciones_recibidas"."impuesto" in ('iva', 'isr')),
	CONSTRAINT "retenciones_recibidas_impuesto_de_la_regla" CHECK ("libro_de_ventas"."retenciones_recibidas"."impuesto" = split_part("libro_de_ventas"."retenciones_recibidas"."regla", '_', 1)),
	CONSTRAINT "retenciones_recibidas_tarjeta_de_liquidacion" CHECK (("libro_de_ventas"."retenciones_recibidas"."origen" = 'liquidacion_de_tarjeta') = ("libro_de_ventas"."retenciones_recibidas"."regla" = 'iva_tarjeta')),
	CONSTRAINT "retenciones_recibidas_documento_o_cartera" CHECK ("libro_de_ventas"."retenciones_recibidas"."documento_id" is not null or "libro_de_ventas"."retenciones_recibidas"."origen" in ('saldo_inicial', 'liquidacion_de_tarjeta')),
	CONSTRAINT "retenciones_recibidas_referencia_de_saldo_inicial" CHECK (("libro_de_ventas"."retenciones_recibidas"."origen" = 'saldo_inicial') = ("libro_de_ventas"."retenciones_recibidas"."referencia_de_saldo_inicial" is not null)
      and ("libro_de_ventas"."retenciones_recibidas"."referencia_de_saldo_inicial" is null or char_length(btrim("libro_de_ventas"."retenciones_recibidas"."referencia_de_saldo_inicial")) between 1 and 60)),
	CONSTRAINT "retenciones_recibidas_periodo_primer_dia" CHECK (extract(day from "libro_de_ventas"."retenciones_recibidas"."periodo_de_aplicacion") = 1),
	CONSTRAINT "retenciones_recibidas_descontada_con_cobro" CHECK (("libro_de_ventas"."retenciones_recibidas"."descontada_en" is null) = ("libro_de_ventas"."retenciones_recibidas"."cobro_id" is null)),
	CONSTRAINT "retenciones_recibidas_base_positiva" CHECK ("libro_de_ventas"."retenciones_recibidas"."base" > 0),
	CONSTRAINT "retenciones_recibidas_porcentaje_rango" CHECK ("libro_de_ventas"."retenciones_recibidas"."porcentaje" is null or "libro_de_ventas"."retenciones_recibidas"."porcentaje" between 0 and 100),
	CONSTRAINT "retenciones_recibidas_monto_propuesto_no_negativo" CHECK ("libro_de_ventas"."retenciones_recibidas"."monto_propuesto" >= 0),
	CONSTRAINT "retenciones_recibidas_monto_rango" CHECK ("libro_de_ventas"."retenciones_recibidas"."monto" between 0 and "libro_de_ventas"."retenciones_recibidas"."base"),
	CONSTRAINT "retenciones_recibidas_monto_antes_de_notas_rango" CHECK ("libro_de_ventas"."retenciones_recibidas"."monto_antes_de_notas" between 0 and "libro_de_ventas"."retenciones_recibidas"."base"),
	CONSTRAINT "retenciones_recibidas_motivo_del_ajuste" CHECK ("libro_de_ventas"."retenciones_recibidas"."monto" = "libro_de_ventas"."retenciones_recibidas"."monto_propuesto" or "libro_de_ventas"."retenciones_recibidas"."motivo_del_ajuste" is not null),
	CONSTRAINT "retenciones_recibidas_motivo_largo" CHECK ("libro_de_ventas"."retenciones_recibidas"."motivo_del_ajuste" is null or char_length(btrim("libro_de_ventas"."retenciones_recibidas"."motivo_del_ajuste")) between 1 and 300),
	CONSTRAINT "retenciones_recibidas_estado_valido" CHECK ("libro_de_ventas"."retenciones_recibidas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "retenciones_recibidas_anulacion_completa" CHECK (("libro_de_ventas"."retenciones_recibidas"."estado" = 'anulada' and "libro_de_ventas"."retenciones_recibidas"."anulado_en" is not null and "libro_de_ventas"."retenciones_recibidas"."anulado_por" is not null and "libro_de_ventas"."retenciones_recibidas"."motivo_de_anulacion" is not null)
      or ("libro_de_ventas"."retenciones_recibidas"."estado" = 'vigente' and "libro_de_ventas"."retenciones_recibidas"."anulado_en" is null and "libro_de_ventas"."retenciones_recibidas"."anulado_por" is null and "libro_de_ventas"."retenciones_recibidas"."motivo_de_anulacion" is null)),
	CONSTRAINT "retenciones_recibidas_motivo_de_anulacion_largo" CHECK ("libro_de_ventas"."retenciones_recibidas"."motivo_de_anulacion" is null or char_length(btrim("libro_de_ventas"."retenciones_recibidas"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."constancias_recibidas" ADD CONSTRAINT "constancias_recibidas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."constancias_recibidas" ADD CONSTRAINT "constancias_recibidas_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."constancias_recibidas" ADD CONSTRAINT "constancias_recibidas_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."constancias_recibidas" ADD CONSTRAINT "constancias_recibidas_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_constancia_fk" FOREIGN KEY ("constancia_id","empresa_id") REFERENCES "libro_de_ventas"."constancias_recibidas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "constancias_recibidas_numero_unico" ON "libro_de_ventas"."constancias_recibidas" USING btree ("empresa_id","cliente_id","impuesto","numero") WHERE "libro_de_ventas"."constancias_recibidas"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "constancias_recibidas_archivo_unico" ON "libro_de_ventas"."constancias_recibidas" USING btree ("archivo_id") WHERE "libro_de_ventas"."constancias_recibidas"."archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "constancias_recibidas_cliente_idx" ON "libro_de_ventas"."constancias_recibidas" USING btree ("empresa_id","cliente_id","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "retenciones_recibidas_documento_regla_unico" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("documento_id","regla") WHERE "libro_de_ventas"."retenciones_recibidas"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "retenciones_recibidas_documento_idx" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("documento_id","empresa_id");--> statement-breakpoint
CREATE INDEX "retenciones_recibidas_cliente_idx" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("empresa_id","cliente_id");--> statement-breakpoint
CREATE INDEX "retenciones_recibidas_constancia_idx" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("constancia_id","empresa_id") WHERE "libro_de_ventas"."retenciones_recibidas"."constancia_id" is not null;--> statement-breakpoint
CREATE INDEX "retenciones_recibidas_periodo_idx" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("empresa_id","periodo_de_aplicacion") WHERE "libro_de_ventas"."retenciones_recibidas"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "retenciones_descontadas_sin_constancia_idx" ON "libro_de_ventas"."retenciones_recibidas" USING btree ("empresa_id","cliente_id","descontada_en") WHERE "libro_de_ventas"."retenciones_recibidas"."estado" = 'vigente' and "libro_de_ventas"."retenciones_recibidas"."constancia_id" is null and "libro_de_ventas"."retenciones_recibidas"."descontada_en" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."constancias_recibidas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."retenciones_recibidas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);