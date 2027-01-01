CREATE TABLE "libro_de_compras"."pagos_de_documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"nota_id" uuid,
	"sentido" text NOT NULL,
	"forma" text NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"retencion_no_practicada" numeric(14, 2) DEFAULT '0' NOT NULL,
	"trato_de_la_retencion" text,
	"movimiento_bancario_id" uuid,
	"medio_del_tercero" text,
	"con_dinero_guardado" boolean DEFAULT false NOT NULL,
	"sin_bancarizar" boolean DEFAULT false NOT NULL,
	"observacion" text,
	"corrige_a_id" uuid,
	"es_aclaracion" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_documentos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "pagos_de_documentos_sentido_valido" CHECK ("libro_de_compras"."pagos_de_documentos"."sentido" in ('pago', 'devolucion')),
	CONSTRAINT "pagos_de_documentos_forma_valida" CHECK ("libro_de_compras"."pagos_de_documentos"."forma" in ('efectivo', 'banco', 'propietario', 'por_aclarar', 'contador')),
	CONSTRAINT "pagos_de_documentos_estado_valido" CHECK ("libro_de_compras"."pagos_de_documentos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "pagos_de_documentos_trato_valido" CHECK ("libro_de_compras"."pagos_de_documentos"."trato_de_la_retencion" in ('absorbida', 'por_cobrar')),
	CONSTRAINT "pagos_de_documentos_medio_valido" CHECK ("libro_de_compras"."pagos_de_documentos"."medio_del_tercero" in ('banco', 'efectivo')),
	CONSTRAINT "pagos_de_documentos_observacion_larga" CHECK (char_length(btrim("libro_de_compras"."pagos_de_documentos"."observacion")) between 1 and 300),
	CONSTRAINT "pagos_de_documentos_monto_positivo" CHECK ("libro_de_compras"."pagos_de_documentos"."monto" > 0),
	CONSTRAINT "pagos_de_documentos_retencion_coherente" CHECK (("libro_de_compras"."pagos_de_documentos"."retencion_no_practicada" > 0) = ("libro_de_compras"."pagos_de_documentos"."trato_de_la_retencion" is not null) and "libro_de_compras"."pagos_de_documentos"."retencion_no_practicada" >= 0
        and ("libro_de_compras"."pagos_de_documentos"."retencion_no_practicada" = 0 or ("libro_de_compras"."pagos_de_documentos"."sentido" = 'pago' and "libro_de_compras"."pagos_de_documentos"."retencion_no_practicada" <= "libro_de_compras"."pagos_de_documentos"."monto"))),
	CONSTRAINT "pagos_de_documentos_movimiento_de_banco" CHECK ("libro_de_compras"."pagos_de_documentos"."movimiento_bancario_id" is null or "libro_de_compras"."pagos_de_documentos"."forma" = 'banco'),
	CONSTRAINT "pagos_de_documentos_dinero_guardado" CHECK (not "libro_de_compras"."pagos_de_documentos"."con_dinero_guardado" or "libro_de_compras"."pagos_de_documentos"."forma" = 'efectivo'),
	CONSTRAINT "pagos_de_documentos_medio_del_tercero" CHECK ("libro_de_compras"."pagos_de_documentos"."medio_del_tercero" is null or "libro_de_compras"."pagos_de_documentos"."forma" = 'propietario'),
	CONSTRAINT "pagos_de_documentos_nota_en_devolucion" CHECK ("libro_de_compras"."pagos_de_documentos"."nota_id" is null or "libro_de_compras"."pagos_de_documentos"."sentido" = 'devolucion'),
	CONSTRAINT "pagos_de_documentos_por_aclarar_es_pago" CHECK ("libro_de_compras"."pagos_de_documentos"."forma" <> 'por_aclarar' or "libro_de_compras"."pagos_de_documentos"."sentido" = 'pago'),
	CONSTRAINT "pagos_de_documentos_aclaracion_con_origen" CHECK (not "libro_de_compras"."pagos_de_documentos"."es_aclaracion" or "libro_de_compras"."pagos_de_documentos"."corrige_a_id" is not null),
	CONSTRAINT "pagos_de_documentos_anulacion_completa" CHECK (("libro_de_compras"."pagos_de_documentos"."estado" = 'anulado') = ("libro_de_compras"."pagos_de_documentos"."anulado_en" is not null and "libro_de_compras"."pagos_de_documentos"."anulado_por" is not null and "libro_de_compras"."pagos_de_documentos"."motivo_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" DROP CONSTRAINT "documentos_destino_valido";--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ADD CONSTRAINT "pagos_de_documentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ADD CONSTRAINT "pagos_de_documentos_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ADD CONSTRAINT "pagos_de_documentos_nota_fk" FOREIGN KEY ("nota_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ADD CONSTRAINT "pagos_de_documentos_movimiento_fk" FOREIGN KEY ("movimiento_bancario_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."pagos_de_documentos" ADD CONSTRAINT "pagos_de_documentos_corrige_fk" FOREIGN KEY ("corrige_a_id","empresa_id") REFERENCES "libro_de_compras"."pagos_de_documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_documentos_un_pago_vigente" ON "libro_de_compras"."pagos_de_documentos" USING btree ("documento_id") WHERE "libro_de_compras"."pagos_de_documentos"."sentido" = 'pago' and "libro_de_compras"."pagos_de_documentos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_fecha_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_documento_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("empresa_id","documento_id");--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_movimiento_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("empresa_id","movimiento_bancario_id") WHERE "libro_de_compras"."pagos_de_documentos"."movimiento_bancario_id" is not null;--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_por_aclarar_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("empresa_id") WHERE "libro_de_compras"."pagos_de_documentos"."forma" = 'por_aclarar' and "libro_de_compras"."pagos_de_documentos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_nota_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("nota_id","empresa_id");--> statement-breakpoint
CREATE INDEX "pagos_de_documentos_corrige_idx" ON "libro_de_compras"."pagos_de_documentos" USING btree ("corrige_a_id","empresa_id");--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_destino_valido" CHECK ("libro_de_compras"."documentos"."destino" in ('cuentas-por-pagar', 'caja-chica', 'cuentas-por-liquidar', 'libro-de-compras'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_compras"."pagos_de_documentos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);