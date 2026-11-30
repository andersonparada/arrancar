CREATE TABLE "parcelas"."usos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"uso" text NOT NULL,
	"detalle" text,
	"desde" date NOT NULL,
	"hasta" date,
	"licencia_inab" text,
	"contrato_id" uuid,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "usos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "usos_uso_valido" CHECK ("parcelas"."usos"."uso" in ('pastoreo', 'cultivo_anual', 'cultivo_permanente', 'plantacion_forestal', 'bosque', 'conservacion', 'infraestructura', 'cedida_a_terceros', 'sin_uso', 'otro')),
	CONSTRAINT "usos_detalle_valido" CHECK ("parcelas"."usos"."detalle" is null or char_length(trim("parcelas"."usos"."detalle")) between 1 and 120),
	CONSTRAINT "usos_otro_con_detalle" CHECK ("parcelas"."usos"."uso" <> 'otro' or "parcelas"."usos"."detalle" is not null),
	CONSTRAINT "usos_fechas_ordenadas" CHECK ("parcelas"."usos"."hasta" is null or "parcelas"."usos"."hasta" >= "parcelas"."usos"."desde"),
	CONSTRAINT "usos_licencia_valida" CHECK ("parcelas"."usos"."licencia_inab" is null or char_length(trim("parcelas"."usos"."licencia_inab")) between 1 and 60),
	CONSTRAINT "usos_observaciones_validas" CHECK ("parcelas"."usos"."observaciones" is null or char_length(trim("parcelas"."usos"."observaciones")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "parcelas"."usos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcelas"."usos" ADD CONSTRAINT "usos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."usos" ADD CONSTRAINT "usos_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id") REFERENCES "parcelas"."parcelas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "usos_parcela_idx" ON "parcelas"."usos" USING btree ("parcela_id","desde" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "usos_contrato_idx" ON "parcelas"."usos" USING btree ("contrato_id") WHERE "parcelas"."usos"."contrato_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "parcelas"."usos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);