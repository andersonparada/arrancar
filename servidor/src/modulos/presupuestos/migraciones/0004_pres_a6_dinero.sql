CREATE TABLE "presupuestos"."ajustes_de_impuestos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"clase" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_de_impuestos_mes_clase_unico" UNIQUE("empresa_id","mes","clase"),
	CONSTRAINT "ajustes_de_impuestos_mes_valido" CHECK (extract(day from "presupuestos"."ajustes_de_impuestos"."mes") = 1),
	CONSTRAINT "ajustes_de_impuestos_clase_valida" CHECK ("presupuestos"."ajustes_de_impuestos"."clase" in ('iva', 'isr', 'ict')),
	CONSTRAINT "ajustes_de_impuestos_monto_valido" CHECK ("presupuestos"."ajustes_de_impuestos"."monto" >= 0),
	CONSTRAINT "ajustes_de_impuestos_motivo_largo" CHECK ("presupuestos"."ajustes_de_impuestos"."motivo" is null or char_length("presupuestos"."ajustes_de_impuestos"."motivo") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."ajustes_de_impuestos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "presupuestos"."seguimientos_de_lo_previsto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"renglon_id" uuid NOT NULL,
	"accion" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"mes_nuevo" date,
	"vigente" boolean DEFAULT true NOT NULL,
	"clave_de_idempotencia" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "seguimientos_accion_valida" CHECK ("presupuestos"."seguimientos_de_lo_previsto"."accion" in ('ya_se_hizo', 'mover', 'quitar')),
	CONSTRAINT "seguimientos_monto_positivo" CHECK ("presupuestos"."seguimientos_de_lo_previsto"."monto" > 0),
	CONSTRAINT "seguimientos_mes_nuevo" CHECK (("presupuestos"."seguimientos_de_lo_previsto"."accion" = 'mover') = ("presupuestos"."seguimientos_de_lo_previsto"."mes_nuevo" is not null) and ("presupuestos"."seguimientos_de_lo_previsto"."mes_nuevo" is null or extract(day from "presupuestos"."seguimientos_de_lo_previsto"."mes_nuevo") = 1))
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ADD COLUMN "sentido" text;--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ADD COLUMN "es_de_planilla" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "presupuestos"."ajustes_de_impuestos" ADD CONSTRAINT "ajustes_de_impuestos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ADD CONSTRAINT "seguimientos_de_lo_previsto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ADD CONSTRAINT "seguimientos_renglon_fk" FOREIGN KEY ("renglon_id","empresa_id") REFERENCES "presupuestos"."renglones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "seguimientos_empresa_idx" ON "presupuestos"."seguimientos_de_lo_previsto" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "seguimientos_renglon_idx" ON "presupuestos"."seguimientos_de_lo_previsto" USING btree ("renglon_id");--> statement-breakpoint
CREATE UNIQUE INDEX "seguimientos_idempotencia_unica" ON "presupuestos"."seguimientos_de_lo_previsto" USING btree ("empresa_id","clave_de_idempotencia") WHERE "presupuestos"."seguimientos_de_lo_previsto"."clave_de_idempotencia" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "presupuestos_rubros_planilla_unico" ON "presupuestos"."rubros" USING btree ("empresa_id") WHERE "presupuestos"."rubros"."es_de_planilla";--> statement-breakpoint
-- Lo ya registrado de «solo dinero» sale: es lo conservador con el dinero.
UPDATE "presupuestos"."rubros" SET "sentido" = 'sale' WHERE "mide" = 'solo_dinero';--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ADD CONSTRAINT "rubros_sentido_valido" CHECK ("presupuestos"."rubros"."sentido" is null or "presupuestos"."rubros"."sentido" in ('entra', 'sale'));--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ADD CONSTRAINT "rubros_sentido_de_solo_dinero" CHECK (("presupuestos"."rubros"."mide" = 'solo_dinero') = ("presupuestos"."rubros"."sentido" is not null));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."ajustes_de_impuestos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."seguimientos_de_lo_previsto" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);