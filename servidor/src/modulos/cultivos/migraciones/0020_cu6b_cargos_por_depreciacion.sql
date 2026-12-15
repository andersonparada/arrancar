CREATE TABLE "cultivos"."cargos_por_depreciacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"activo_fijo_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"fecha" date NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid,
	"rubro_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"forma" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cargos_por_depreciacion_estado_valido" CHECK ("cultivos"."cargos_por_depreciacion"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "cargos_por_depreciacion_forma_valida" CHECK ("cultivos"."cargos_por_depreciacion"."forma" in ('automatica', 'manual')),
	CONSTRAINT "cargos_por_depreciacion_mes_valido" CHECK (extract(day from "cultivos"."cargos_por_depreciacion"."mes") = 1),
	CONSTRAINT "cargos_por_depreciacion_fecha_del_mes" CHECK ("cultivos"."cargos_por_depreciacion"."fecha" >= "cultivos"."cargos_por_depreciacion"."mes"),
	CONSTRAINT "cargos_por_depreciacion_monto_positivo" CHECK ("cultivos"."cargos_por_depreciacion"."monto" > 0),
	CONSTRAINT "cargos_por_depreciacion_anulacion_completa" CHECK (("cultivos"."cargos_por_depreciacion"."estado" = 'anulado') = ("cultivos"."cargos_por_depreciacion"."anulado_en" is not null) and ("cultivos"."cargos_por_depreciacion"."anulado_en" is not null) = ("cultivos"."cargos_por_depreciacion"."anulado_por" is not null) and ("cultivos"."cargos_por_depreciacion"."anulado_por" is not null) = ("cultivos"."cargos_por_depreciacion"."motivo_de_anulacion" is not null)),
	CONSTRAINT "cargos_por_depreciacion_motivo_de_anulacion_rango" CHECK ("cultivos"."cargos_por_depreciacion"."motivo_de_anulacion" is null or char_length("cultivos"."cargos_por_depreciacion"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "cargos_por_depreciacion_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."cargos_por_depreciacion"."estado" = 'anulado') = ("cultivos"."cargos_por_depreciacion"."fecha_de_anulacion" is not null)),
	CONSTRAINT "cargos_por_depreciacion_fecha_de_anulacion_valida" CHECK ("cultivos"."cargos_por_depreciacion"."fecha_de_anulacion" is null or "cultivos"."cargos_por_depreciacion"."fecha_de_anulacion" >= "cultivos"."cargos_por_depreciacion"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ADD CONSTRAINT "cargos_por_depreciacion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ADD CONSTRAINT "cargos_por_depreciacion_activo_fk" FOREIGN KEY ("activo_fijo_id","empresa_id") REFERENCES "activos_fijos"."activos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ADD CONSTRAINT "cargos_por_depreciacion_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ADD CONSTRAINT "cargos_por_depreciacion_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cargos_por_depreciacion" ADD CONSTRAINT "cargos_por_depreciacion_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cargos_por_depreciacion_uno_por_destino" ON "cultivos"."cargos_por_depreciacion" USING btree ("empresa_id","activo_fijo_id","mes",coalesce("ciclo_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "cultivos"."cargos_por_depreciacion"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "cargos_por_depreciacion_activo_idx" ON "cultivos"."cargos_por_depreciacion" USING btree ("activo_fijo_id","mes");--> statement-breakpoint
CREATE INDEX "cargos_por_depreciacion_ciclo_idx" ON "cultivos"."cargos_por_depreciacion" USING btree ("ciclo_id") WHERE "cultivos"."cargos_por_depreciacion"."ciclo_id" is not null;--> statement-breakpoint
CREATE INDEX "cargos_por_depreciacion_bolsa_idx" ON "cultivos"."cargos_por_depreciacion" USING btree ("localidad_id","fecha") WHERE "cultivos"."cargos_por_depreciacion"."ciclo_id" is null;--> statement-breakpoint
CREATE INDEX "cargos_por_depreciacion_rubro_idx" ON "cultivos"."cargos_por_depreciacion" USING btree ("rubro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."cargos_por_depreciacion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."cargos_por_depreciacion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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