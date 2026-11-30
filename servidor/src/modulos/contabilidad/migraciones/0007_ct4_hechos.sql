CREATE TABLE "contabilidad"."hechos" (
	"empresa_id" uuid NOT NULL,
	"evento_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"fecha_del_hecho" date NOT NULL,
	"estado" text NOT NULL,
	"error_codigo" text,
	"error_detalle" text,
	"intentos" smallint DEFAULT 1 NOT NULL,
	"procesado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hechos_pkey" PRIMARY KEY("empresa_id","evento_id"),
	CONSTRAINT "hechos_estado_valido" CHECK ("contabilidad"."hechos"."estado" in ('pendiente', 'contabilizado', 'sin_partida', 'con_error', 'anterior_al_inicio')),
	CONSTRAINT "hechos_error_segun_estado" CHECK (("contabilidad"."hechos"."estado" = 'con_error') = ("contabilidad"."hechos"."error_codigo" is not null)),
	CONSTRAINT "hechos_intentos_positivos" CHECK ("contabilidad"."hechos"."intentos" >= 1)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."hechos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."hechos" ADD CONSTRAINT "hechos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."hechos" ADD CONSTRAINT "hechos_evento_id_registro_de_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "core"."registro_de_eventos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hechos_por_resolver_idx" ON "contabilidad"."hechos" USING btree ("empresa_id","estado","fecha_del_hecho") WHERE "contabilidad"."hechos"."estado" in ('pendiente', 'con_error');--> statement-breakpoint
CREATE INDEX "hechos_nombre_idx" ON "contabilidad"."hechos" USING btree ("empresa_id","nombre","fecha_del_hecho");--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_hecho_fk" FOREIGN KEY ("empresa_id","hecho_evento_id") REFERENCES "contabilidad"."hechos"("empresa_id","evento_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa" ON "contabilidad"."hechos" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "contabilidad"."hechos" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "cambiar_en_la_empresa" ON "contabilidad"."hechos" AS PERMISSIVE FOR UPDATE TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);