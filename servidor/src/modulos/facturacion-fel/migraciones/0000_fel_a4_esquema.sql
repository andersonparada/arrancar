CREATE SCHEMA "facturacion_fel";
--> statement-breakpoint
CREATE TABLE "facturacion_fel"."conexiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"certificador" text NOT NULL,
	"uso" text NOT NULL,
	"es_de_practica" boolean NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"nit_del_emisor" text,
	"detenida_en" timestamp with time zone,
	"motivo_de_detencion" text,
	"probada_en" timestamp with time zone,
	"resultado_de_la_prueba" text,
	"fecha_del_contrato" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conexiones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conexiones_id_empresa_uso_unico" UNIQUE("id","empresa_id","uso"),
	CONSTRAINT "conexiones_nombre" CHECK (char_length("facturacion_fel"."conexiones"."nombre") between 1 and 80),
	CONSTRAINT "conexiones_certificador" CHECK ("facturacion_fel"."conexiones"."certificador" ~ '^[a-z][a-z0-9-]{1,30}$'),
	CONSTRAINT "conexiones_uso" CHECK ("facturacion_fel"."conexiones"."uso" in ('operacion', 'pruebas')),
	CONSTRAINT "conexiones_estado" CHECK ("facturacion_fel"."conexiones"."estado" in ('borrador', 'activa', 'solo_consulta', 'cerrada')),
	CONSTRAINT "conexiones_nit" CHECK (char_length("facturacion_fel"."conexiones"."nit_del_emisor") between 1 and 20),
	CONSTRAINT "conexiones_nit_al_activar" CHECK ("facturacion_fel"."conexiones"."estado" not in ('activa', 'solo_consulta') or "facturacion_fel"."conexiones"."nit_del_emisor" is not null),
	CONSTRAINT "conexiones_simulador_en_practica" CHECK (("facturacion_fel"."conexiones"."certificador" = 'simulador') = "facturacion_fel"."conexiones"."es_de_practica"),
	CONSTRAINT "conexiones_motivo_de_detencion" CHECK ("facturacion_fel"."conexiones"."motivo_de_detencion" in ('credencial', 'restauracion', 'nit', 'a_mano')),
	CONSTRAINT "conexiones_detencion_completa" CHECK (("facturacion_fel"."conexiones"."detenida_en" is null) = ("facturacion_fel"."conexiones"."motivo_de_detencion" is null))
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."conexiones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."credenciales" (
	"conexion_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"campo" text NOT NULL,
	"cifrado" "bytea" NOT NULL,
	"iv" "bytea" NOT NULL,
	"version_de_clave" smallint NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "credenciales_pk" PRIMARY KEY("conexion_id","campo")
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."credenciales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."datos_del_emisor" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"es_de_practica" boolean DEFAULT false NOT NULL,
	"correo_de_copia" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "datos_del_emisor_practica_unico" UNIQUE("empresa_id","es_de_practica"),
	CONSTRAINT "datos_del_emisor_correo" CHECK (char_length("facturacion_fel"."datos_del_emisor"."correo_de_copia") between 1 and 254)
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."datos_del_emisor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."resoluciones_fiscales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"numero" text NOT NULL,
	"fecha" date NOT NULL,
	"vigente_desde" date NOT NULL,
	"vigente_hasta" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "resoluciones_fiscales_clase" CHECK ("facturacion_fel"."resoluciones_fiscales"."clase" in ('pago_directo_isr', 'exencion_de_isr')),
	CONSTRAINT "resoluciones_fiscales_numero" CHECK (char_length("facturacion_fel"."resoluciones_fiscales"."numero") between 4 and 50),
	CONSTRAINT "resoluciones_fiscales_vigencia" CHECK ("facturacion_fel"."resoluciones_fiscales"."vigente_hasta" >= "facturacion_fel"."resoluciones_fiscales"."vigente_desde")
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."resoluciones_fiscales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."conexiones" ADD CONSTRAINT "conexiones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."conexiones" ADD CONSTRAINT "conexiones_emisor_fk" FOREIGN KEY ("empresa_id","es_de_practica") REFERENCES "facturacion_fel"."datos_del_emisor"("empresa_id","es_de_practica") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."credenciales" ADD CONSTRAINT "credenciales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."credenciales" ADD CONSTRAINT "credenciales_conexion_fk" FOREIGN KEY ("conexion_id","empresa_id") REFERENCES "facturacion_fel"."conexiones"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."datos_del_emisor" ADD CONSTRAINT "datos_del_emisor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."resoluciones_fiscales" ADD CONSTRAINT "resoluciones_fiscales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conexiones_nombre_unico" ON "facturacion_fel"."conexiones" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "conexiones_estado_idx" ON "facturacion_fel"."conexiones" USING btree ("empresa_id","estado");--> statement-breakpoint
CREATE INDEX "credenciales_empresa_idx" ON "facturacion_fel"."credenciales" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "resoluciones_fiscales_empresa_idx" ON "facturacion_fel"."resoluciones_fiscales" USING btree ("empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "facturacion_fel"."conexiones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "facturacion_fel"."credenciales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "facturacion_fel"."datos_del_emisor" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "facturacion_fel"."resoluciones_fiscales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);