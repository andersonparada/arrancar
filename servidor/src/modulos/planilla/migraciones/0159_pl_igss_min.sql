CREATE TABLE "planilla"."ajustes_minimos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"declaracion_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"destino" text NOT NULL,
	"localidad_id" uuid,
	"actividad" text NOT NULL,
	"circunscripcion" smallint,
	"salario" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cuotas" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base" numeric(14, 2) DEFAULT '0' NOT NULL,
	"base_mes_completo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"dias_de_relacion" integer NOT NULL,
	"dias_del_periodo" integer NOT NULL,
	"calculado" boolean NOT NULL,
	"ajuste" numeric(14, 2) DEFAULT '0' NOT NULL,
	"ajuste_maximo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"revisar" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_minimos_montos_validos" CHECK ("planilla"."ajustes_minimos"."ajuste" >= 0 and "planilla"."ajustes_minimos"."ajuste_maximo" >= "planilla"."ajustes_minimos"."ajuste")
);
--> statement-breakpoint
ALTER TABLE "planilla"."ajustes_minimos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "ajuste_estimado" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "ajuste_maximo" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "ajuste" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "ajuste_de_produccion" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "total_de_la_boleta" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "recargos" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "recargos_pagados" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD COLUMN "motivo_del_ajuste" text;--> statement-breakpoint
ALTER TABLE "planilla"."ajustes_minimos" ADD CONSTRAINT "ajustes_minimos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."ajustes_minimos" ADD CONSTRAINT "ajustes_minimos_declaracion_fk" FOREIGN KEY ("declaracion_id","empresa_id") REFERENCES "planilla"."declaraciones_de_igss"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_minimos_declaracion_idx" ON "planilla"."ajustes_minimos" USING btree ("declaracion_id");--> statement-breakpoint
CREATE INDEX "ajustes_minimos_empresa_idx" ON "planilla"."ajustes_minimos" USING btree ("empresa_id");--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD CONSTRAINT "declaraciones_ajuste_valido" CHECK ("planilla"."declaraciones_de_igss"."ajuste" >= 0 and "planilla"."declaraciones_de_igss"."recargos" >= 0 and "planilla"."declaraciones_de_igss"."ajuste_de_produccion" between 0 and "planilla"."declaraciones_de_igss"."ajuste");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."ajustes_minimos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);