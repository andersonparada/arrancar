CREATE TABLE "presupuestos"."cambios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"renglon_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"clase" text NOT NULL,
	"traslado_id" uuid,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cambios_clase_valida" CHECK ("presupuestos"."cambios"."clase" in ('ampliacion', 'reduccion', 'traslado')),
	CONSTRAINT "cambios_signo" CHECK ("presupuestos"."cambios"."monto" <> 0 and ("presupuestos"."cambios"."clase" <> 'ampliacion' or "presupuestos"."cambios"."monto" > 0) and ("presupuestos"."cambios"."clase" <> 'reduccion' or "presupuestos"."cambios"."monto" < 0)),
	CONSTRAINT "cambios_traslado_con_id" CHECK (("presupuestos"."cambios"."clase" = 'traslado') = ("presupuestos"."cambios"."traslado_id" is not null)),
	CONSTRAINT "cambios_motivo_largo" CHECK ("presupuestos"."cambios"."motivo" is null or char_length("presupuestos"."cambios"."motivo") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."cambios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "presupuestos"."presupuestos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"mes_inicial" date NOT NULL,
	"meses" smallint NOT NULL,
	"fuente_del_real" text,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"aprobado_por" uuid,
	"aprobado_en" timestamp with time zone,
	"es_principal" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "presupuestos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "presupuestos_nombre_largo" CHECK (char_length(btrim("presupuestos"."presupuestos"."nombre")) between 1 and 100),
	CONSTRAINT "presupuestos_mes_inicial_valido" CHECK (extract(day from "presupuestos"."presupuestos"."mes_inicial") = 1),
	CONSTRAINT "presupuestos_meses_validos" CHECK ("presupuestos"."presupuestos"."meses" between 1 and 24),
	CONSTRAINT "presupuestos_estado_valido" CHECK ("presupuestos"."presupuestos"."estado" in ('borrador', 'aprobado', 'cerrado')),
	CONSTRAINT "presupuestos_fuente_valida" CHECK ("presupuestos"."presupuestos"."fuente_del_real" in ('contabilidad', 'libro_de_compras', 'ninguna')),
	CONSTRAINT "presupuestos_aprobacion_completa" CHECK (num_nonnulls("presupuestos"."presupuestos"."aprobado_por", "presupuestos"."presupuestos"."aprobado_en", "presupuestos"."presupuestos"."fuente_del_real") = case when "presupuestos"."presupuestos"."estado" = 'borrador' then 0 else 3 end),
	CONSTRAINT "presupuestos_principal_aprobado" CHECK (not "presupuestos"."presupuestos"."es_principal" or "presupuestos"."presupuestos"."estado" <> 'borrador')
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."presupuestos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "presupuestos"."renglones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"presupuesto_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"descripcion" text,
	"monto_original" numeric(14, 2) NOT NULL,
	"cantidad" numeric(14, 4),
	"costo_unitario" numeric(15, 6),
	"meses_para_pagar" smallint DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "renglones_mes_valido" CHECK (extract(day from "presupuestos"."renglones"."mes") = 1),
	CONSTRAINT "renglones_descripcion_larga" CHECK ("presupuestos"."renglones"."descripcion" is null or char_length("presupuestos"."renglones"."descripcion") between 1 and 120),
	CONSTRAINT "renglones_monto_valido" CHECK ("presupuestos"."renglones"."monto_original" >= 0),
	CONSTRAINT "renglones_cantidad_valida" CHECK (("presupuestos"."renglones"."cantidad" is null or "presupuestos"."renglones"."cantidad" > 0) and ("presupuestos"."renglones"."costo_unitario" is null or "presupuestos"."renglones"."costo_unitario" >= 0)),
	CONSTRAINT "renglones_monto_calculado" CHECK ("presupuestos"."renglones"."cantidad" is null or "presupuestos"."renglones"."costo_unitario" is null or "presupuestos"."renglones"."monto_original" = round("presupuestos"."renglones"."cantidad" * "presupuestos"."renglones"."costo_unitario", 2)),
	CONSTRAINT "renglones_meses_para_pagar" CHECK ("presupuestos"."renglones"."meses_para_pagar" between 0 and 24)
);
--> statement-breakpoint
ALTER TABLE "presupuestos"."renglones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "presupuestos"."cambios" ADD CONSTRAINT "cambios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."cambios" ADD CONSTRAINT "cambios_renglon_fk" FOREIGN KEY ("renglon_id","empresa_id") REFERENCES "presupuestos"."renglones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."presupuestos" ADD CONSTRAINT "presupuestos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."renglones" ADD CONSTRAINT "renglones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."renglones" ADD CONSTRAINT "renglones_presupuesto_fk" FOREIGN KEY ("presupuesto_id","empresa_id") REFERENCES "presupuestos"."presupuestos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presupuestos"."renglones" ADD CONSTRAINT "renglones_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "presupuestos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cambios_empresa_idx" ON "presupuestos"."cambios" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "cambios_renglon_idx" ON "presupuestos"."cambios" USING btree ("renglon_id");--> statement-breakpoint
CREATE INDEX "presupuestos_empresa_idx" ON "presupuestos"."presupuestos" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "renglones_empresa_idx" ON "presupuestos"."renglones" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "renglones_presupuesto_mes_idx" ON "presupuestos"."renglones" USING btree ("presupuesto_id","mes");--> statement-breakpoint
CREATE INDEX "renglones_rubro_idx" ON "presupuestos"."renglones" USING btree ("rubro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."cambios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."presupuestos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "presupuestos"."renglones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);