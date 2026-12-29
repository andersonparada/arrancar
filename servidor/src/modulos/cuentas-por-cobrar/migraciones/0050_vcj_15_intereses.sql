CREATE TABLE "cuentas_por_cobrar"."activaciones_de_intereses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"encendido" boolean NOT NULL,
	"motivo" text NOT NULL,
	"version_del_aviso" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "activaciones_de_intereses_con_aviso" CHECK (not "cuentas_por_cobrar"."activaciones_de_intereses"."encendido" or "cuentas_por_cobrar"."activaciones_de_intereses"."version_del_aviso" is not null)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."activaciones_de_intereses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."intereses_liquidados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"documento_de_interes_id" uuid,
	"importe" numeric(14, 2) NOT NULL,
	"desde" date NOT NULL,
	"hasta" date NOT NULL,
	"capital" numeric(14, 2) NOT NULL,
	"dias" integer NOT NULL,
	"tasa_anual" numeric(5, 2) NOT NULL,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "intereses_liquidados_documento_cargo_unico" UNIQUE("documento_de_interes_id","cargo_id"),
	CONSTRAINT "intereses_liquidados_importe_positivo" CHECK ("cuentas_por_cobrar"."intereses_liquidados"."importe" > 0),
	CONSTRAINT "intereses_liquidados_tipo" CHECK (("cuentas_por_cobrar"."intereses_liquidados"."tipo" = 'documentado' and "cuentas_por_cobrar"."intereses_liquidados"."documento_de_interes_id" is not null)
        or ("cuentas_por_cobrar"."intereses_liquidados"."tipo" = 'condonado' and "cuentas_por_cobrar"."intereses_liquidados"."documento_de_interes_id" is null and "cuentas_por_cobrar"."intereses_liquidados"."motivo" is not null))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."intereses_liquidados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."pactos_de_interes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tasa_anual" numeric(5, 2) NOT NULL,
	"dias_de_gracia" integer NOT NULL,
	"desde" date NOT NULL,
	"hasta" date,
	"uso_del_cliente" text NOT NULL,
	"justificacion_del_uso" text NOT NULL,
	"motivo_de_la_tasa" text,
	"archivo_id" uuid NOT NULL,
	"promedio_de_referencia" numeric(5, 2) NOT NULL,
	"fuente_de_referencia" text NOT NULL,
	"fecha_de_referencia" date NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pactos_de_interes_tasa_positiva" CHECK ("cuentas_por_cobrar"."pactos_de_interes"."tasa_anual" > 0),
	CONSTRAINT "pactos_de_interes_gracia" CHECK ("cuentas_por_cobrar"."pactos_de_interes"."dias_de_gracia" >= 0),
	CONSTRAINT "pactos_de_interes_fechas" CHECK ("cuentas_por_cobrar"."pactos_de_interes"."hasta" is null or "cuentas_por_cobrar"."pactos_de_interes"."hasta" >= "cuentas_por_cobrar"."pactos_de_interes"."desde"),
	CONSTRAINT "pactos_de_interes_uso" CHECK ("cuentas_por_cobrar"."pactos_de_interes"."uso_del_cliente" in ('reventa', 'produccion'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pactos_de_interes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."activaciones_de_intereses" ADD CONSTRAINT "activaciones_de_intereses_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."intereses_liquidados" ADD CONSTRAINT "intereses_liquidados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."intereses_liquidados" ADD CONSTRAINT "intereses_liquidados_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."intereses_liquidados" ADD CONSTRAINT "intereses_liquidados_documento_fk" FOREIGN KEY ("documento_de_interes_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pactos_de_interes" ADD CONSTRAINT "pactos_de_interes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pactos_de_interes" ADD CONSTRAINT "pactos_de_interes_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pactos_de_interes" ADD CONSTRAINT "pactos_de_interes_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activaciones_de_intereses_empresa_idx" ON "cuentas_por_cobrar"."activaciones_de_intereses" USING btree ("empresa_id","creado_en");--> statement-breakpoint
CREATE INDEX "intereses_liquidados_cargo_idx" ON "cuentas_por_cobrar"."intereses_liquidados" USING btree ("cargo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pactos_de_interes_en_pie_unico" ON "cuentas_por_cobrar"."pactos_de_interes" USING btree ("empresa_id","cliente_id") WHERE "cuentas_por_cobrar"."pactos_de_interes"."hasta" is null;--> statement-breakpoint
CREATE INDEX "pactos_de_interes_cliente_idx" ON "cuentas_por_cobrar"."pactos_de_interes" USING btree ("cliente_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."activaciones_de_intereses" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."intereses_liquidados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."pactos_de_interes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);