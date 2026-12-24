CREATE TABLE "core"."duenos_de_empresas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"designado_por" uuid NOT NULL,
	"designado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"retirado_por" uuid,
	"retirado_en" timestamp with time zone,
	"motivo_de_retiro" text,
	CONSTRAINT "duenos_de_empresas_motivo_valido" CHECK (char_length(btrim("core"."duenos_de_empresas"."motivo")) between 5 and 300),
	CONSTRAINT "duenos_de_empresas_retiro_completo" CHECK (num_nulls("core"."duenos_de_empresas"."retirado_por", "core"."duenos_de_empresas"."retirado_en", "core"."duenos_de_empresas"."motivo_de_retiro") in (0, 3)),
	CONSTRAINT "duenos_de_empresas_motivo_de_retiro_valido" CHECK (char_length(btrim("core"."duenos_de_empresas"."motivo_de_retiro")) between 5 and 300)
);
--> statement-breakpoint
ALTER TABLE "core"."duenos_de_empresas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "core"."duenos_de_empresas" ADD CONSTRAINT "duenos_de_empresas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."duenos_de_empresas" ADD CONSTRAINT "duenos_de_empresas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."duenos_de_empresas" ADD CONSTRAINT "duenos_de_empresas_designado_por_usuarios_id_fk" FOREIGN KEY ("designado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."duenos_de_empresas" ADD CONSTRAINT "duenos_de_empresas_retirado_por_usuarios_id_fk" FOREIGN KEY ("retirado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "duenos_de_empresas_vigente_unico" ON "core"."duenos_de_empresas" USING btree ("empresa_id","usuario_id") WHERE "core"."duenos_de_empresas"."retirado_en" is null;--> statement-breakpoint
CREATE INDEX "duenos_de_empresas_usuario_idx" ON "core"."duenos_de_empresas" USING btree ("usuario_id");--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa_o_soporte" ON "core"."duenos_de_empresas" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid or core.transaccion_de_superacceso());--> statement-breakpoint
CREATE POLICY "nombrar_solo_soporte" ON "core"."duenos_de_empresas" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.transaccion_de_superacceso());--> statement-breakpoint
CREATE POLICY "retirar_solo_soporte" ON "core"."duenos_de_empresas" AS PERMISSIVE FOR UPDATE TO "arrancar_app" USING (core.transaccion_de_superacceso()) WITH CHECK (core.transaccion_de_superacceso());