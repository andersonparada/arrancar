CREATE TABLE "cuentas_por_cobrar"."compensaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"tercero_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"cobro_id" uuid NOT NULL,
	"pago_id" uuid NOT NULL,
	"contrasena_creada_id" uuid,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"referencia_del_acuerdo" text NOT NULL,
	"tipo_de_respaldo" text DEFAULT 'liquidacion_firmada' NOT NULL,
	"numero_de_respaldo" text,
	"fecha_de_respaldo" date,
	"motivo_de_la_fecha" text,
	"observaciones" text,
	"archivo_id" uuid,
	"sin_retencion_por_cobrar_confirmada" boolean DEFAULT false NOT NULL,
	"sin_retencion_por_pagar_confirmada" boolean DEFAULT false NOT NULL,
	"aviso_del_umbral" text,
	"suma_del_mes" numeric(14, 2),
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"referencia_de_anulacion" text,
	"anulada_por_error_de_registro" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "compensaciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "compensaciones_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "compensaciones_clave_unica" UNIQUE("empresa_id","clave_de_idempotencia"),
	CONSTRAINT "compensaciones_cobro_unico" UNIQUE("cobro_id"),
	CONSTRAINT "compensaciones_pago_unico" UNIQUE("pago_id"),
	CONSTRAINT "compensaciones_monto_positivo" CHECK ("cuentas_por_cobrar"."compensaciones"."monto" > 0),
	CONSTRAINT "compensaciones_numero_positivo" CHECK ("cuentas_por_cobrar"."compensaciones"."numero" > 0 and "cuentas_por_cobrar"."compensaciones"."anio_de_numero" >= 0),
	CONSTRAINT "compensaciones_aviso_valido" CHECK ("cuentas_por_cobrar"."compensaciones"."aviso_del_umbral" is null or "cuentas_por_cobrar"."compensaciones"."aviso_del_umbral" in ('avisar', 'bloquear')),
	CONSTRAINT "compensaciones_solo_quetzales" CHECK ("cuentas_por_cobrar"."compensaciones"."moneda" = 'GTQ' and "cuentas_por_cobrar"."compensaciones"."tipo_de_cambio" = 1),
	CONSTRAINT "compensaciones_respaldo_valido" CHECK ("cuentas_por_cobrar"."compensaciones"."tipo_de_respaldo" in ('liquidacion_firmada', 'escritura_publica', 'contrato_de_cuenta_corriente')),
	CONSTRAINT "compensaciones_respaldo_con_numero_y_fecha" CHECK ("cuentas_por_cobrar"."compensaciones"."tipo_de_respaldo" = 'liquidacion_firmada' or num_nonnulls("cuentas_por_cobrar"."compensaciones"."numero_de_respaldo", "cuentas_por_cobrar"."compensaciones"."fecha_de_respaldo") = 2),
	CONSTRAINT "compensaciones_referencia_larga" CHECK (char_length(btrim("cuentas_por_cobrar"."compensaciones"."referencia_del_acuerdo")) between 1 and 100),
	CONSTRAINT "compensaciones_numero_de_respaldo_largo" CHECK ("cuentas_por_cobrar"."compensaciones"."numero_de_respaldo" is null or char_length(btrim("cuentas_por_cobrar"."compensaciones"."numero_de_respaldo")) between 1 and 60),
	CONSTRAINT "compensaciones_motivo_de_la_fecha_largo" CHECK ("cuentas_por_cobrar"."compensaciones"."motivo_de_la_fecha" is null or char_length(btrim("cuentas_por_cobrar"."compensaciones"."motivo_de_la_fecha")) between 1 and 300),
	CONSTRAINT "compensaciones_observaciones_largas" CHECK ("cuentas_por_cobrar"."compensaciones"."observaciones" is null or char_length(btrim("cuentas_por_cobrar"."compensaciones"."observaciones")) between 1 and 500),
	CONSTRAINT "compensaciones_estado_valido" CHECK ("cuentas_por_cobrar"."compensaciones"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "compensaciones_anulacion_completa" CHECK (("cuentas_por_cobrar"."compensaciones"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."compensaciones"."anulado_en", "cuentas_por_cobrar"."compensaciones"."anulado_por", "cuentas_por_cobrar"."compensaciones"."motivo_de_anulacion") = 3)),
	CONSTRAINT "compensaciones_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."compensaciones"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."compensaciones"."motivo_de_anulacion")) between 1 and 300),
	CONSTRAINT "compensaciones_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."compensaciones"."estado" = 'anulado') = ("cuentas_por_cobrar"."compensaciones"."fecha_de_anulacion" is not null)),
	CONSTRAINT "compensaciones_anulacion_no_anterior" CHECK ("cuentas_por_cobrar"."compensaciones"."fecha_de_anulacion" >= "cuentas_por_cobrar"."compensaciones"."fecha"),
	CONSTRAINT "compensaciones_anulacion_con_acuerdo_o_error" CHECK (case when "cuentas_por_cobrar"."compensaciones"."estado" = 'anulado' then ("cuentas_por_cobrar"."compensaciones"."referencia_de_anulacion" is not null) <> "cuentas_por_cobrar"."compensaciones"."anulada_por_error_de_registro" else "cuentas_por_cobrar"."compensaciones"."referencia_de_anulacion" is null and not "cuentas_por_cobrar"."compensaciones"."anulada_por_error_de_registro" end),
	CONSTRAINT "compensaciones_referencia_de_anulacion_larga" CHECK ("cuentas_por_cobrar"."compensaciones"."referencia_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."compensaciones"."referencia_de_anulacion")) between 1 and 100)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."compensaciones_renglones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"compensacion_id" uuid NOT NULL,
	"lado" text NOT NULL,
	"documento_id" uuid NOT NULL,
	"etiqueta" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"saldo_anterior" numeric(14, 2) NOT NULL,
	"retencion" numeric(14, 2) DEFAULT '0' NOT NULL,
	"autorizado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "compensaciones_renglones_documento_unico" UNIQUE("compensacion_id","lado","documento_id"),
	CONSTRAINT "compensaciones_renglones_lado_valido" CHECK ("cuentas_por_cobrar"."compensaciones_renglones"."lado" in ('por_cobrar', 'por_pagar')),
	CONSTRAINT "compensaciones_renglones_montos" CHECK ("cuentas_por_cobrar"."compensaciones_renglones"."monto" > 0 and "cuentas_por_cobrar"."compensaciones_renglones"."monto" <= "cuentas_por_cobrar"."compensaciones_renglones"."saldo_anterior" and "cuentas_por_cobrar"."compensaciones_renglones"."retencion" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones_renglones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" DROP CONSTRAINT "cobros_forma_valida";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" DROP CONSTRAINT "cobros_numeracion_segun_forma";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id","tercero_id") REFERENCES "terceros"."clientes"("id","cuenta_id","tercero_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_proveedor_fk" FOREIGN KEY ("proveedor_id","cuenta_id","tercero_id") REFERENCES "terceros"."proveedores"("id","cuenta_id","tercero_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_pago_fk" FOREIGN KEY ("pago_id","empresa_id","proveedor_id") REFERENCES "cuentas_por_pagar"."pagos"("id","empresa_id","proveedor_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_contrasena_fk" FOREIGN KEY ("contrasena_creada_id","empresa_id","proveedor_id") REFERENCES "cuentas_por_pagar"."contrasenas"("id","empresa_id","proveedor_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones" ADD CONSTRAINT "compensaciones_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones_renglones" ADD CONSTRAINT "compensaciones_renglones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."compensaciones_renglones" ADD CONSTRAINT "compensaciones_renglones_compensacion_fk" FOREIGN KEY ("compensacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."compensaciones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "compensaciones_fecha_idx" ON "cuentas_por_cobrar"."compensaciones" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "compensaciones_cliente_idx" ON "cuentas_por_cobrar"."compensaciones" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "compensaciones_proveedor_idx" ON "cuentas_por_cobrar"."compensaciones" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "compensaciones_contrasena_idx" ON "cuentas_por_cobrar"."compensaciones" USING btree ("contrasena_creada_id") WHERE "cuentas_por_cobrar"."compensaciones"."contrasena_creada_id" is not null;--> statement-breakpoint
CREATE INDEX "compensaciones_archivo_idx" ON "cuentas_por_cobrar"."compensaciones" USING btree ("archivo_id") WHERE "cuentas_por_cobrar"."compensaciones"."archivo_id" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_forma_valida" CHECK ("cuentas_por_cobrar"."cobros"."forma" in ('deposito', 'nota_ligada', 'solo_retenciones', 'cuenta_de_apertura', 'saldo_inicial', 'tarjeta', 'caja', 'directo', 'compensacion'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_numeracion_segun_forma" CHECK (("cuentas_por_cobrar"."cobros"."forma" in ('saldo_inicial', 'cuenta_de_apertura', 'compensacion')) = ("cuentas_por_cobrar"."cobros"."numeracion_id" is null));--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa" ON "cuentas_por_cobrar"."compensaciones" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "cuentas_por_cobrar"."compensaciones" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "cambiar_en_la_empresa" ON "cuentas_por_cobrar"."compensaciones" AS PERMISSIVE FOR UPDATE TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "cuentas_por_cobrar"."compensaciones_renglones" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa" ON "cuentas_por_cobrar"."compensaciones_renglones" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);