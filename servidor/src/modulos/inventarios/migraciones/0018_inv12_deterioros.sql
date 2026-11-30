CREATE TABLE "inventarios"."deterioros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"articulo_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"cantidad_evaluada" numeric(16, 4) NOT NULL,
	"valor_neto_realizable_unitario" numeric(15, 6) NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "deterioros_numero_unico" UNIQUE("empresa_id","numero"),
	CONSTRAINT "deterioros_numero_positivo" CHECK ("inventarios"."deterioros"."numero" > 0),
	CONSTRAINT "deterioros_clase" CHECK ("inventarios"."deterioros"."clase" in ('deterioro', 'reversion')),
	CONSTRAINT "deterioros_estado" CHECK ("inventarios"."deterioros"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "deterioros_monto_positivo" CHECK ("inventarios"."deterioros"."monto" > 0),
	CONSTRAINT "deterioros_cantidad_positiva" CHECK ("inventarios"."deterioros"."cantidad_evaluada" > 0),
	CONSTRAINT "deterioros_vnr_no_negativo" CHECK ("inventarios"."deterioros"."valor_neto_realizable_unitario" >= 0),
	CONSTRAINT "deterioros_motivo_largo" CHECK (char_length(btrim("inventarios"."deterioros"."motivo")) between 1 and 500),
	CONSTRAINT "deterioros_anulacion_completa" CHECK (("inventarios"."deterioros"."estado" = 'anulado') = ("inventarios"."deterioros"."anulado_en" is not null and "inventarios"."deterioros"."anulado_por" is not null and "inventarios"."deterioros"."motivo_de_anulacion" is not null)),
	CONSTRAINT "deterioros_motivo_de_anulacion_largo" CHECK ("inventarios"."deterioros"."motivo_de_anulacion" is null or char_length(btrim("inventarios"."deterioros"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."deterioros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."deterioros" ADD CONSTRAINT "deterioros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."deterioros" ADD CONSTRAINT "deterioros_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deterioros_articulo_fecha_idx" ON "inventarios"."deterioros" USING btree ("articulo_id","fecha");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."deterioros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);