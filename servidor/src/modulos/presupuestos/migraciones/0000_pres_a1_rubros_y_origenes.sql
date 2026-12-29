CREATE SCHEMA "presupuestos";
--> statement-breakpoint
CREATE TABLE "presupuestos"."origenes_de_rubros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"mide" text NOT NULL,
	"cuenta_id" uuid,
	"concepto_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "origenes_uno_solo" CHECK (num_nonnulls("presupuestos"."origenes_de_rubros"."cuenta_id", "presupuestos"."origenes_de_rubros"."concepto_id") = 1),
	CONSTRAINT "origenes_medida_de_cuenta" CHECK ("presupuestos"."origenes_de_rubros"."cuenta_id" is null or "presupuestos"."origenes_de_rubros"."mide" in ('ingreso', 'gasto')),
	CONSTRAINT "origenes_medida_de_concepto" CHECK ("presupuestos"."origenes_de_rubros"."concepto_id" is null or "presupuestos"."origenes_de_rubros"."mide" in ('gasto', 'compra', 'inversion'))
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."origenes_de_rubros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "presupuestos"."rubros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"grupo" text,
	"orden" smallint NOT NULL,
	"mide" text NOT NULL,
	"mueve_dinero" boolean DEFAULT true NOT NULL,
	"paga_iva" boolean DEFAULT true NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "rubros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "rubros_id_mide_empresa_unico" UNIQUE("id","mide","empresa_id"),
	CONSTRAINT "rubros_mide_valido" CHECK ("presupuestos"."rubros"."mide" in ('ingreso', 'gasto', 'compra', 'inversion', 'solo_dinero')),
	CONSTRAINT "rubros_nombre_largo" CHECK (char_length(btrim("presupuestos"."rubros"."nombre")) between 1 and 100),
	CONSTRAINT "rubros_grupo_largo" CHECK ("presupuestos"."rubros"."grupo" is null or char_length("presupuestos"."rubros"."grupo") between 1 and 60),
	CONSTRAINT "rubros_orden_valido" CHECK ("presupuestos"."rubros"."orden" between 0 and 999)
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "presupuestos"."origenes_de_rubros" ADD CONSTRAINT "origenes_de_rubros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."origenes_de_rubros" ADD CONSTRAINT "origenes_rubro_fk" FOREIGN KEY ("rubro_id","mide","empresa_id") REFERENCES "presupuestos"."rubros"("id","mide","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."origenes_de_rubros" ADD CONSTRAINT "origenes_cuenta_fk" FOREIGN KEY ("cuenta_id","empresa_id") REFERENCES "contabilidad"."cuentas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."origenes_de_rubros" ADD CONSTRAINT "origenes_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "libro_de_compras"."conceptos_de_gasto"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."rubros" ADD CONSTRAINT "rubros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "origenes_cuenta_unica" ON "presupuestos"."origenes_de_rubros" USING btree ("empresa_id","cuenta_id") WHERE "presupuestos"."origenes_de_rubros"."cuenta_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "origenes_concepto_unico" ON "presupuestos"."origenes_de_rubros" USING btree ("empresa_id","concepto_id","mide") WHERE "presupuestos"."origenes_de_rubros"."concepto_id" is not null;--> statement-breakpoint
CREATE INDEX "origenes_empresa_idx" ON "presupuestos"."origenes_de_rubros" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "origenes_rubro_idx" ON "presupuestos"."origenes_de_rubros" USING btree ("rubro_id");--> statement-breakpoint
CREATE INDEX "origenes_cuenta_idx" ON "presupuestos"."origenes_de_rubros" USING btree ("cuenta_id");--> statement-breakpoint
CREATE INDEX "origenes_concepto_idx" ON "presupuestos"."origenes_de_rubros" USING btree ("concepto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "presupuestos_rubros_nombre_unico" ON "presupuestos"."rubros" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "rubros_empresa_idx" ON "presupuestos"."rubros" USING btree ("empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."origenes_de_rubros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."rubros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);