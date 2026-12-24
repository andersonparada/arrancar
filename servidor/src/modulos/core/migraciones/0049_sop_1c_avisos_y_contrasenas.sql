CREATE TABLE "core"."avisos_de_la_cuenta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cuenta_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"suceso" text NOT NULL,
	"sobre_usuario_id" uuid NOT NULL,
	"motivo" text,
	"recuperacion_anterior_en" timestamp with time zone,
	"ocurrido_en" timestamp with time zone DEFAULT now() NOT NULL,
	"entendido_en" timestamp with time zone,
	CONSTRAINT "avisos_de_la_cuenta_suceso" CHECK ("core"."avisos_de_la_cuenta"."suceso" in ('fin_del_alta', 'recuperacion'))
);
--> statement-breakpoint
ALTER TABLE "core"."avisos_de_la_cuenta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."contrasenas_puestas_por_la_empresa" (
	"cuenta_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"puesta_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"puesta_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contrasenas_puestas_por_la_empresa_cuenta_id_usuario_id_pk" PRIMARY KEY("cuenta_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "core"."contrasenas_puestas_por_la_empresa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "core"."avisos_de_la_cuenta" ADD CONSTRAINT "avisos_de_la_cuenta_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."avisos_de_la_cuenta" ADD CONSTRAINT "avisos_de_la_cuenta_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."avisos_de_la_cuenta" ADD CONSTRAINT "avisos_de_la_cuenta_sobre_usuario_id_usuarios_id_fk" FOREIGN KEY ("sobre_usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."contrasenas_puestas_por_la_empresa" ADD CONSTRAINT "contrasenas_puestas_por_la_empresa_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."contrasenas_puestas_por_la_empresa" ADD CONSTRAINT "contrasenas_puestas_por_la_empresa_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "avisos_de_la_cuenta_destinatario_idx" ON "core"."avisos_de_la_cuenta" USING btree ("cuenta_id","usuario_id");--> statement-breakpoint
CREATE POLICY "leer_en_la_cuenta" ON "core"."avisos_de_la_cuenta" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "avisar_en_la_cuenta" ON "core"."avisos_de_la_cuenta" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "entender_el_propio" ON "core"."avisos_de_la_cuenta" AS PERMISSIVE FOR UPDATE TO "arrancar_app" USING (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid and usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid) WITH CHECK (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid and usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "leer_sin_filtro" ON "core"."contrasenas_puestas_por_la_empresa" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "crear_en_la_cuenta" ON "core"."contrasenas_puestas_por_la_empresa" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "cambiar_en_la_cuenta" ON "core"."contrasenas_puestas_por_la_empresa" AS PERMISSIVE FOR UPDATE TO "arrancar_app" USING (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid) WITH CHECK (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid);