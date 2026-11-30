CREATE TABLE "contabilidad"."saldos_de_periodo" (
	"empresa_id" uuid NOT NULL,
	"ejercicio" smallint NOT NULL,
	"mes" smallint NOT NULL,
	"cuenta_id" uuid NOT NULL,
	"debe" numeric(14, 2) NOT NULL,
	"haber" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "saldos_de_periodo_pkey" PRIMARY KEY("empresa_id","ejercicio","mes","cuenta_id"),
	CONSTRAINT "saldos_de_periodo_montos_validos" CHECK ("contabilidad"."saldos_de_periodo"."debe" >= 0 and "contabilidad"."saldos_de_periodo"."haber" >= 0)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."saldos_de_periodo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD COLUMN "numero_de_diario" integer;--> statement-breakpoint
ALTER TABLE "contabilidad"."saldos_de_periodo" ADD CONSTRAINT "saldos_de_periodo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."saldos_de_periodo" ADD CONSTRAINT "saldos_de_periodo_periodo_fk" FOREIGN KEY ("empresa_id","ejercicio","mes") REFERENCES "contabilidad"."periodos"("empresa_id","ejercicio","mes") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."saldos_de_periodo" ADD CONSTRAINT "saldos_de_periodo_cuenta_fk" FOREIGN KEY ("cuenta_id","empresa_id") REFERENCES "contabilidad"."cuentas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saldos_de_periodo_cuenta_idx" ON "contabilidad"."saldos_de_periodo" USING btree ("cuenta_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partidas_numero_de_diario_unico" ON "contabilidad"."partidas" USING btree ("empresa_id","ejercicio","numero_de_diario") WHERE "contabilidad"."partidas"."numero_de_diario" is not null;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_diario_solo_con_numero" CHECK ("contabilidad"."partidas"."numero_de_diario" is null or "contabilidad"."partidas"."numero" is not null);--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_diario_positivo" CHECK ("contabilidad"."partidas"."numero_de_diario" is null or "contabilidad"."partidas"."numero_de_diario" > 0);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."saldos_de_periodo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);