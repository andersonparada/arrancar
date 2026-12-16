CREATE TABLE "planilla"."vigencias_de_provisiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"rige_desde" date NOT NULL,
	"registrar" boolean NOT NULL,
	"anterior" boolean NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid
);
--> statement-breakpoint
ALTER TABLE "planilla"."vigencias_de_provisiones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."movimientos_de_provision" ADD COLUMN "contable" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD COLUMN "custodio_tercero_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."vigencias_de_provisiones" ADD CONSTRAINT "vigencias_de_provisiones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vigencias_de_provisiones_empresa_idx" ON "planilla"."vigencias_de_provisiones" USING btree ("empresa_id","rige_desde");--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_de_efectivo_custodio_tercero_id_terceros_id_fk" FOREIGN KEY ("custodio_tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_tercero_del_custodio" CHECK ("planilla"."retiros_de_efectivo"."custodio_tercero_id" is null or "planilla"."retiros_de_efectivo"."destino_del_faltante" = 'cuenta_por_cobrar_al_custodio');--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."vigencias_de_provisiones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);