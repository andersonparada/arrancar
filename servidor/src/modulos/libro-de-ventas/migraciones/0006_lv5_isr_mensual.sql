CREATE TABLE "libro_de_ventas"."pagos_de_isr_mensual" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"periodo" date NOT NULL,
	"pagado_en" date NOT NULL,
	"foto" jsonb NOT NULL,
	"numero_de_formulario" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_isr_mensual_periodo_primer_dia" CHECK ("libro_de_ventas"."pagos_de_isr_mensual"."periodo" = date_trunc('month', "libro_de_ventas"."pagos_de_isr_mensual"."periodo")::date),
	CONSTRAINT "pagos_de_isr_mensual_estado_valido" CHECK ("libro_de_ventas"."pagos_de_isr_mensual"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "pagos_de_isr_mensual_formulario_largo" CHECK ("libro_de_ventas"."pagos_de_isr_mensual"."numero_de_formulario" is null or char_length(btrim("libro_de_ventas"."pagos_de_isr_mensual"."numero_de_formulario")) between 1 and 40),
	CONSTRAINT "pagos_de_isr_mensual_foto_acotada" CHECK (pg_column_size("libro_de_ventas"."pagos_de_isr_mensual"."foto") <= 1048576),
	CONSTRAINT "pagos_de_isr_mensual_anulacion_completa" CHECK (("libro_de_ventas"."pagos_de_isr_mensual"."estado" = 'anulado' and "libro_de_ventas"."pagos_de_isr_mensual"."anulado_en" is not null and "libro_de_ventas"."pagos_de_isr_mensual"."anulado_por" is not null and char_length(btrim("libro_de_ventas"."pagos_de_isr_mensual"."motivo_de_anulacion")) between 1 and 300)
        or ("libro_de_ventas"."pagos_de_isr_mensual"."estado" = 'vigente' and "libro_de_ventas"."pagos_de_isr_mensual"."anulado_en" is null and "libro_de_ventas"."pagos_de_isr_mensual"."anulado_por" is null and "libro_de_ventas"."pagos_de_isr_mensual"."motivo_de_anulacion" is null))
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."pagos_de_isr_mensual" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."pagos_de_isr_mensual" ADD CONSTRAINT "pagos_de_isr_mensual_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_isr_mensual_vigente_unico" ON "libro_de_ventas"."pagos_de_isr_mensual" USING btree ("empresa_id","periodo") WHERE "libro_de_ventas"."pagos_de_isr_mensual"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "pagos_de_isr_mensual_periodo_idx" ON "libro_de_ventas"."pagos_de_isr_mensual" USING btree ("empresa_id","periodo");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."pagos_de_isr_mensual" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);