CREATE TABLE "libro_de_ventas"."bajas_sin_cartera" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"forma" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"referencia_en_destino_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "bajas_sin_cartera_forma_valida" CHECK ("libro_de_ventas"."bajas_sin_cartera"."forma" in ('ingreso_a_cartera')),
	CONSTRAINT "bajas_sin_cartera_monto_positivo" CHECK ("libro_de_ventas"."bajas_sin_cartera"."monto" > 0),
	CONSTRAINT "bajas_sin_cartera_estado_valido" CHECK ("libro_de_ventas"."bajas_sin_cartera"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "bajas_sin_cartera_anulacion_completa" CHECK (("libro_de_ventas"."bajas_sin_cartera"."estado" = 'anulada' and "libro_de_ventas"."bajas_sin_cartera"."anulado_en" is not null and "libro_de_ventas"."bajas_sin_cartera"."anulado_por" is not null and "libro_de_ventas"."bajas_sin_cartera"."motivo_de_anulacion" is not null)
        or ("libro_de_ventas"."bajas_sin_cartera"."estado" = 'vigente' and "libro_de_ventas"."bajas_sin_cartera"."anulado_en" is null and "libro_de_ventas"."bajas_sin_cartera"."anulado_por" is null and "libro_de_ventas"."bajas_sin_cartera"."motivo_de_anulacion" is null)),
	CONSTRAINT "bajas_sin_cartera_motivo_de_anulacion_largo" CHECK ("libro_de_ventas"."bajas_sin_cartera"."motivo_de_anulacion" is null or char_length(btrim("libro_de_ventas"."bajas_sin_cartera"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."bajas_sin_cartera" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "libro_de_ventas"."liquidaciones_de_documento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"momento" text DEFAULT 'registro' NOT NULL,
	"clase" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"cuenta_bancaria_id" uuid,
	"referencia" text,
	"motivo_sin_contraprestacion" text,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "liquidaciones_de_documento_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "liquidaciones_de_documento_unico" UNIQUE NULLS NOT DISTINCT("documento_id","momento","clase","cuenta_bancaria_id"),
	CONSTRAINT "liquidaciones_momento_valido" CHECK ("libro_de_ventas"."liquidaciones_de_documento"."momento" in ('registro', 'anulacion')),
	CONSTRAINT "liquidaciones_clase_valida" CHECK ("libro_de_ventas"."liquidaciones_de_documento"."clase" in ('contado_caja', 'valores_por_depositar', 'contado_banco', 'tarjeta_por_liquidar', 'por_cobrar_sin_cartera', 'compensacion', 'en_especie', 'sin_contraprestacion', 'devuelto_caja', 'devuelto_valores_por_depositar', 'devuelto_banco', 'reverso_tarjeta_por_liquidar', 'rebaja_por_cobrar_sin_cartera', 'saldo_a_favor_sin_cartera')),
	CONSTRAINT "liquidaciones_monto_positivo" CHECK ("libro_de_ventas"."liquidaciones_de_documento"."monto" > 0),
	CONSTRAINT "liquidaciones_cuenta_solo_en_banco" CHECK ("libro_de_ventas"."liquidaciones_de_documento"."cuenta_bancaria_id" is null or "libro_de_ventas"."liquidaciones_de_documento"."clase" in ('contado_banco', 'devuelto_banco')),
	CONSTRAINT "liquidaciones_referencia_largo" CHECK ("libro_de_ventas"."liquidaciones_de_documento"."referencia" is null or char_length(btrim("libro_de_ventas"."liquidaciones_de_documento"."referencia")) between 1 and 100),
	CONSTRAINT "liquidaciones_motivo_sin_contraprestacion_valido" CHECK (("libro_de_ventas"."liquidaciones_de_documento"."clase" = 'sin_contraprestacion') = ("libro_de_ventas"."liquidaciones_de_documento"."motivo_sin_contraprestacion" is not null)
      and ("libro_de_ventas"."liquidaciones_de_documento"."motivo_sin_contraprestacion" is null or "libro_de_ventas"."liquidaciones_de_documento"."motivo_sin_contraprestacion" in ('retiro_de_propietario', 'autoconsumo', 'muestras_y_promocion', 'donacion', 'faltante_de_inventario'))),
	CONSTRAINT "liquidaciones_motivo_largo" CHECK (("libro_de_ventas"."liquidaciones_de_documento"."motivo" is null or char_length(btrim("libro_de_ventas"."liquidaciones_de_documento"."motivo")) between 1 and 300)
      and ("libro_de_ventas"."liquidaciones_de_documento"."motivo" is not null or "libro_de_ventas"."liquidaciones_de_documento"."clase" not in ('compensacion', 'en_especie')))
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."liquidaciones_de_documento" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."documentos" ADD COLUMN "anulacion_pendiente_en_destino_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."bajas_sin_cartera" ADD CONSTRAINT "bajas_sin_cartera_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."bajas_sin_cartera" ADD CONSTRAINT "bajas_sin_cartera_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."liquidaciones_de_documento" ADD CONSTRAINT "liquidaciones_de_documento_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."liquidaciones_de_documento" ADD CONSTRAINT "liquidaciones_de_documento_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."liquidaciones_de_documento" ADD CONSTRAINT "liquidaciones_de_documento_cuenta_fk" FOREIGN KEY ("cuenta_bancaria_id","empresa_id") REFERENCES "bancos"."cuentas_bancarias"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bajas_sin_cartera_ingreso_vigente_unico" ON "libro_de_ventas"."bajas_sin_cartera" USING btree ("documento_id") WHERE "libro_de_ventas"."bajas_sin_cartera"."forma" = 'ingreso_a_cartera' and "libro_de_ventas"."bajas_sin_cartera"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "bajas_sin_cartera_documento_idx" ON "libro_de_ventas"."bajas_sin_cartera" USING btree ("empresa_id","documento_id");--> statement-breakpoint
CREATE INDEX "liquidaciones_de_documento_clase_idx" ON "libro_de_ventas"."liquidaciones_de_documento" USING btree ("empresa_id","clase");--> statement-breakpoint
CREATE INDEX "liquidaciones_de_documento_cuenta_idx" ON "libro_de_ventas"."liquidaciones_de_documento" USING btree ("cuenta_bancaria_id") WHERE "libro_de_ventas"."liquidaciones_de_documento"."cuenta_bancaria_id" is not null;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."documentos" ADD CONSTRAINT "documentos_anulacion_pendiente_con_destino" CHECK ("libro_de_ventas"."documentos"."anulacion_pendiente_en_destino_en" is null
      or ("libro_de_ventas"."documentos"."estado" = 'anulado' and "libro_de_ventas"."documentos"."destino" is not null and "libro_de_ventas"."documentos"."causa_de_anulacion" = 'fel_anulada_en_la_sat'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."bajas_sin_cartera" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."liquidaciones_de_documento" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);