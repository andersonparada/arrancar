CREATE TABLE "cultivos"."lineas_de_reparto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"reparto_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"base_calculada" numeric(18, 4) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_reparto_ciclo_unico" UNIQUE("reparto_id","ciclo_id"),
	CONSTRAINT "lineas_de_reparto_monto_positivo" CHECK ("cultivos"."lineas_de_reparto"."monto" > 0),
	CONSTRAINT "lineas_de_reparto_base_valida" CHECK ("cultivos"."lineas_de_reparto"."base_calculada" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."lineas_de_reparto" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."repartos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"fecha" date NOT NULL,
	"base" text NOT NULL,
	"de_cierre" boolean DEFAULT false NOT NULL,
	"rubro_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"superficie_util_m_2" numeric(14, 2),
	"monto_no_absorbido" numeric(14, 2) DEFAULT '0' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "repartos_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "repartos_estado_valido" CHECK ("cultivos"."repartos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "repartos_base_valida" CHECK ("cultivos"."repartos"."base" in ('superficie_util_por_dias', 'solo_sembrado', 'manual')),
	CONSTRAINT "repartos_mes_valido" CHECK (extract(day from "cultivos"."repartos"."mes") = 1),
	CONSTRAINT "repartos_fecha_del_mes" CHECK ("cultivos"."repartos"."fecha" >= "cultivos"."repartos"."mes"),
	CONSTRAINT "repartos_monto_positivo" CHECK ("cultivos"."repartos"."monto" > 0),
	CONSTRAINT "repartos_no_absorbido_valido" CHECK ("cultivos"."repartos"."monto_no_absorbido" >= 0 and "cultivos"."repartos"."monto_no_absorbido" <= "cultivos"."repartos"."monto"),
	CONSTRAINT "repartos_superficie_valida" CHECK ("cultivos"."repartos"."superficie_util_m_2" is null or "cultivos"."repartos"."superficie_util_m_2" > 0),
	CONSTRAINT "repartos_cierre_en_diciembre" CHECK (not "cultivos"."repartos"."de_cierre" or extract(month from "cultivos"."repartos"."mes") = 12),
	CONSTRAINT "repartos_anulacion_completa" CHECK (("cultivos"."repartos"."estado" = 'anulado') = ("cultivos"."repartos"."anulado_en" is not null) and ("cultivos"."repartos"."anulado_en" is not null) = ("cultivos"."repartos"."anulado_por" is not null) and ("cultivos"."repartos"."anulado_por" is not null) = ("cultivos"."repartos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "repartos_motivo_de_anulacion_rango" CHECK ("cultivos"."repartos"."motivo_de_anulacion" is null or char_length("cultivos"."repartos"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "repartos_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."repartos"."estado" = 'anulado') = ("cultivos"."repartos"."fecha_de_anulacion" is not null)),
	CONSTRAINT "repartos_fecha_de_anulacion_valida" CHECK ("cultivos"."repartos"."fecha_de_anulacion" is null or "cultivos"."repartos"."fecha_de_anulacion" >= "cultivos"."repartos"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."repartos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."lineas_de_reparto" ADD CONSTRAINT "lineas_de_reparto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."lineas_de_reparto" ADD CONSTRAINT "lineas_de_reparto_reparto_fk" FOREIGN KEY ("reparto_id","empresa_id","localidad_id") REFERENCES "cultivos"."repartos"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."lineas_de_reparto" ADD CONSTRAINT "lineas_de_reparto_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."repartos" ADD CONSTRAINT "repartos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."repartos" ADD CONSTRAINT "repartos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."repartos" ADD CONSTRAINT "repartos_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_reparto_ciclo_idx" ON "cultivos"."lineas_de_reparto" USING btree ("ciclo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "repartos_uno_por_mes" ON "cultivos"."repartos" USING btree ("empresa_id","localidad_id","mes") WHERE "cultivos"."repartos"."estado" = 'vigente' and not "cultivos"."repartos"."de_cierre";--> statement-breakpoint
CREATE UNIQUE INDEX "repartos_uno_de_cierre_por_mes" ON "cultivos"."repartos" USING btree ("empresa_id","localidad_id","mes") WHERE "cultivos"."repartos"."estado" = 'vigente' and "cultivos"."repartos"."de_cierre";--> statement-breakpoint
CREATE INDEX "repartos_localidad_mes_idx" ON "cultivos"."repartos" USING btree ("localidad_id","mes");--> statement-breakpoint
CREATE INDEX "repartos_rubro_idx" ON "cultivos"."repartos" USING btree ("rubro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."lineas_de_reparto" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."lineas_de_reparto" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."repartos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."repartos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));