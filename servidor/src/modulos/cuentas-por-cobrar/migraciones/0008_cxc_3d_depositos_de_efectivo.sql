CREATE TABLE "cuentas_por_cobrar"."depositos_de_efectivo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_bancaria_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"total_de_recibos" numeric(14, 2) NOT NULL,
	"monto_depositado" numeric(14, 2) NOT NULL,
	"diferencia" numeric(14, 2) DEFAULT '0' NOT NULL,
	"motivo_de_diferencia" text,
	"referencia" text,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "depositos_de_efectivo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "depositos_de_efectivo_estado_valido" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "depositos_de_efectivo_montos_positivos" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."total_de_recibos" > 0 and "cuentas_por_cobrar"."depositos_de_efectivo"."monto_depositado" > 0),
	CONSTRAINT "depositos_de_efectivo_diferencia_cuadra" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."diferencia" = "cuentas_por_cobrar"."depositos_de_efectivo"."monto_depositado" - "cuentas_por_cobrar"."depositos_de_efectivo"."total_de_recibos"),
	CONSTRAINT "depositos_de_efectivo_diferencia_con_motivo" CHECK (("cuentas_por_cobrar"."depositos_de_efectivo"."diferencia" = 0) = ("cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_diferencia" is null)),
	CONSTRAINT "depositos_de_efectivo_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."depositos_de_efectivo"."estado" = 'anulado') = ("cuentas_por_cobrar"."depositos_de_efectivo"."fecha_de_anulacion" is not null)),
	CONSTRAINT "depositos_de_efectivo_motivo_de_diferencia_largo" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_diferencia" is null or char_length(btrim("cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_diferencia")) between 1 and 300),
	CONSTRAINT "depositos_de_efectivo_referencia_larga" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."depositos_de_efectivo"."referencia")) between 1 and 100),
	CONSTRAINT "depositos_de_efectivo_solo_quetzales" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."moneda" = 'GTQ' and "cuentas_por_cobrar"."depositos_de_efectivo"."tipo_de_cambio" = 1),
	CONSTRAINT "depositos_de_efectivo_anulacion_completa" CHECK (("cuentas_por_cobrar"."depositos_de_efectivo"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."depositos_de_efectivo"."anulado_en", "cuentas_por_cobrar"."depositos_de_efectivo"."anulado_por", "cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_anulacion") = 3)),
	CONSTRAINT "depositos_de_efectivo_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."depositos_de_efectivo"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD COLUMN "deposito_de_efectivo_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo" ADD CONSTRAINT "depositos_de_efectivo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo" ADD CONSTRAINT "depositos_de_efectivo_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo" ADD CONSTRAINT "depositos_de_efectivo_cuenta_bancaria_fk" FOREIGN KEY ("cuenta_bancaria_id","empresa_id") REFERENCES "bancos"."cuentas_bancarias"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."depositos_de_efectivo" ADD CONSTRAINT "depositos_de_efectivo_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "depositos_de_efectivo_movimiento_unico" ON "cuentas_por_cobrar"."depositos_de_efectivo" USING btree ("movimiento_id");--> statement-breakpoint
CREATE INDEX "depositos_de_efectivo_fecha_idx" ON "cuentas_por_cobrar"."depositos_de_efectivo" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "depositos_de_efectivo_cuenta_bancaria_idx" ON "cuentas_por_cobrar"."depositos_de_efectivo" USING btree ("cuenta_bancaria_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_deposito_de_efectivo_fk" FOREIGN KEY ("deposito_de_efectivo_id","empresa_id") REFERENCES "cuentas_por_cobrar"."depositos_de_efectivo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cobros_deposito_de_efectivo_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("deposito_de_efectivo_id") WHERE "cuentas_por_cobrar"."cobros"."deposito_de_efectivo_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_directo_pendiente_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","fecha") WHERE "cuentas_por_cobrar"."cobros"."forma" = 'directo' and "cuentas_por_cobrar"."cobros"."medio" = 'efectivo' and "cuentas_por_cobrar"."cobros"."estado" = 'vigente' and "cuentas_por_cobrar"."cobros"."deposito_de_efectivo_id" is null;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_deposito_solo_de_efectivo_directo" CHECK ("cuentas_por_cobrar"."cobros"."deposito_de_efectivo_id" is null or ("cuentas_por_cobrar"."cobros"."forma" = 'directo' and "cuentas_por_cobrar"."cobros"."medio" = 'efectivo'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."depositos_de_efectivo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);