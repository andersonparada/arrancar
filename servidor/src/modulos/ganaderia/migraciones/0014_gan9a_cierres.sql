CREATE TABLE "ganaderia"."cierres" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"accion" text NOT NULL,
	"cerrado_hasta" date NOT NULL,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cierres_accion_valida" CHECK ("ganaderia"."cierres"."accion" in ('cerrar', 'reabrir')),
	CONSTRAINT "cierres_motivo_rango" CHECK ("ganaderia"."cierres"."motivo" is null or char_length(btrim("ganaderia"."cierres"."motivo")) between 10 and 300),
	CONSTRAINT "cierres_motivo_al_reabrir" CHECK (("ganaderia"."cierres"."accion" = 'reabrir') = ("ganaderia"."cierres"."motivo" is not null))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."cierres" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."cierres" ADD CONSTRAINT "cierres_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cierres_vigente_idx" ON "ganaderia"."cierres" USING btree ("empresa_id","creado_en" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."cierres" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.periodos', 'Reabrir el cierre de Ganadería destapa existencias ya informadas a la SAT (Código Tributario arts. 112 "A" y 47)')
ON CONFLICT DO NOTHING;
