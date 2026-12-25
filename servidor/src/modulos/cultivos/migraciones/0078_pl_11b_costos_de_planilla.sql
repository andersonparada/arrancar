CREATE TABLE "cultivos"."costos_de_planilla" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid,
	"labor_id" uuid,
	"labor_del_dia_id" uuid NOT NULL,
	"planilla_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"fecha_del_hecho" date NOT NULL,
	"fecha" date NOT NULL,
	"salarial" numeric(14, 2) NOT NULL,
	"cargas" numeric(14, 2) NOT NULL,
	"sin_igss" numeric(14, 2) NOT NULL,
	"liberaciones" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "costos_de_planilla_tipo_valido" CHECK ("cultivos"."costos_de_planilla"."tipo" in ('cargo', 'reversa')),
	CONSTRAINT "costos_de_planilla_siembra_completa" CHECK (("cultivos"."costos_de_planilla"."ciclo_id" is null) = ("cultivos"."costos_de_planilla"."labor_id" is null)),
	CONSTRAINT "costos_de_planilla_hecho_no_posterior" CHECK ("cultivos"."costos_de_planilla"."fecha_del_hecho" <= "cultivos"."costos_de_planilla"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_origen_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_signo_de_su_origen";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ADD CONSTRAINT "costos_de_planilla_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ADD CONSTRAINT "costos_de_planilla_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ADD CONSTRAINT "costos_de_planilla_labor_fk" FOREIGN KEY ("labor_id","empresa_id","localidad_id") REFERENCES "cultivos"."labores"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ADD CONSTRAINT "costos_de_planilla_tarjeta_fk" FOREIGN KEY ("labor_del_dia_id","empresa_id") REFERENCES "planilla"."tarjetas_del_dia"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_de_planilla" ADD CONSTRAINT "costos_de_planilla_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "costos_de_planilla_unico" ON "cultivos"."costos_de_planilla" USING btree ("planilla_id","labor_del_dia_id",coalesce("labor_id", '00000000-0000-0000-0000-000000000000'::uuid),"tipo");--> statement-breakpoint
CREATE INDEX "costos_de_planilla_bolsa_idx" ON "cultivos"."costos_de_planilla" USING btree ("empresa_id","localidad_id","fecha") WHERE "cultivos"."costos_de_planilla"."ciclo_id" is null;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_origen_valido" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('saldo_inicial', 'jornales', 'planilla', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'cosecha', 'perdida', 'liquidacion', 'traslado_a_activo', 'traslado_entre_ciclos', 'deterioro_del_ciclo', 'ajuste_de_renta'));--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_signo_de_su_origen" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('planilla', 'recalculo_de_insumos', 'liquidacion', 'traslado_entre_ciclos', 'deterioro_del_ciclo', 'ajuste_de_renta') or ("cultivos"."costos_del_ciclo"."monto" > 0) = ("cultivos"."costos_del_ciclo"."es_reversa" = ("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'traslado_a_activo'))));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."costos_de_planilla" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."costos_de_planilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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