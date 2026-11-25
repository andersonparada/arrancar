CREATE TABLE "parcelas"."cuotas_de_renta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"contrato_id" uuid NOT NULL,
	"numero" smallint NOT NULL,
	"vencimiento" date NOT NULL,
	"periodo_desde" date NOT NULL,
	"periodo_hasta" date NOT NULL,
	"monto" numeric(14, 2),
	"cantidad" numeric(14, 3),
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"referencia" text,
	"marcada_en" timestamp with time zone,
	"marcada_por" uuid,
	"motivo_de_omision" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cuotas_de_renta_numero_unico" UNIQUE("contrato_id","numero"),
	CONSTRAINT "cuotas_de_renta_numero_positivo" CHECK ("parcelas"."cuotas_de_renta"."numero" > 0),
	CONSTRAINT "cuotas_de_renta_periodo_ordenado" CHECK ("parcelas"."cuotas_de_renta"."periodo_hasta" >= "parcelas"."cuotas_de_renta"."periodo_desde"),
	CONSTRAINT "cuotas_de_renta_estado_valido" CHECK ("parcelas"."cuotas_de_renta"."estado" in ('pendiente', 'documentada', 'omitida')),
	CONSTRAINT "cuotas_de_renta_monto_valido" CHECK ("parcelas"."cuotas_de_renta"."monto" is null or "parcelas"."cuotas_de_renta"."monto" > 0),
	CONSTRAINT "cuotas_de_renta_cantidad_valida" CHECK ("parcelas"."cuotas_de_renta"."cantidad" is null or "parcelas"."cuotas_de_renta"."cantidad" > 0),
	CONSTRAINT "cuotas_de_renta_una_sola_medida" CHECK ("parcelas"."cuotas_de_renta"."monto" is null or "parcelas"."cuotas_de_renta"."cantidad" is null),
	CONSTRAINT "cuotas_de_renta_referencia_valida" CHECK (("parcelas"."cuotas_de_renta"."referencia" is null or (char_length("parcelas"."cuotas_de_renta"."referencia") between 1 and 150 and "parcelas"."cuotas_de_renta"."referencia" = btrim("parcelas"."cuotas_de_renta"."referencia")))),
	CONSTRAINT "cuotas_de_renta_referencia_documentada" CHECK ("parcelas"."cuotas_de_renta"."referencia" is null or "parcelas"."cuotas_de_renta"."estado" = 'documentada'),
	CONSTRAINT "cuotas_de_renta_marca_completa" CHECK (("parcelas"."cuotas_de_renta"."estado" <> 'pendiente') = ("parcelas"."cuotas_de_renta"."marcada_en" is not null) and ("parcelas"."cuotas_de_renta"."marcada_en" is not null) = ("parcelas"."cuotas_de_renta"."marcada_por" is not null)),
	CONSTRAINT "cuotas_de_renta_motivo_de_omision" CHECK (("parcelas"."cuotas_de_renta"."estado" = 'omitida') = ("parcelas"."cuotas_de_renta"."motivo_de_omision" is not null)),
	CONSTRAINT "cuotas_de_renta_motivo_valido" CHECK (("parcelas"."cuotas_de_renta"."motivo_de_omision" is null or (char_length("parcelas"."cuotas_de_renta"."motivo_de_omision") between 1 and 300 and "parcelas"."cuotas_de_renta"."motivo_de_omision" = btrim("parcelas"."cuotas_de_renta"."motivo_de_omision"))))
);
--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD CONSTRAINT "cuotas_de_renta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."cuotas_de_renta" ADD CONSTRAINT "cuotas_de_renta_contrato_fk" FOREIGN KEY ("contrato_id","empresa_id") REFERENCES "parcelas"."contratos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cuotas_de_renta_estado_idx" ON "parcelas"."cuotas_de_renta" USING btree ("empresa_id","estado","vencimiento");--> statement-breakpoint
CREATE INDEX "cuotas_de_renta_contrato_idx" ON "parcelas"."cuotas_de_renta" USING btree ("contrato_id","vencimiento");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "parcelas"."cuotas_de_renta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);