CREATE TABLE "planilla"."repartos_de_linea" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"linea_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tarjeta_id" uuid,
	"destino" text NOT NULL,
	"localidad_de_destino_id" uuid NOT NULL,
	"departamento_id" uuid,
	"modulo_de_rubro" text,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "repartos_de_linea_destino_valido" CHECK ("planilla"."repartos_de_linea"."destino" in ('administracion', 'ventas', 'produccion')),
	CONSTRAINT "repartos_de_linea_rubro_valido" CHECK ("planilla"."repartos_de_linea"."modulo_de_rubro" is null or "planilla"."repartos_de_linea"."modulo_de_rubro" in ('cultivos', 'ganaderia')),
	CONSTRAINT "repartos_de_linea_monto_no_negativo" CHECK ("planilla"."repartos_de_linea"."monto" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD COLUMN "tarjeta_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ADD CONSTRAINT "repartos_de_linea_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ADD CONSTRAINT "repartos_de_linea_linea_fk" FOREIGN KEY ("linea_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."lineas_de_recibo"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ADD CONSTRAINT "repartos_de_linea_tarjeta_fk" FOREIGN KEY ("tarjeta_id","empresa_id") REFERENCES "planilla"."tarjetas_del_dia"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ADD CONSTRAINT "repartos_de_linea_destino_fk" FOREIGN KEY ("localidad_de_destino_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."repartos_de_linea" ADD CONSTRAINT "repartos_de_linea_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repartos_de_linea_por_tarjeta_unico" ON "planilla"."repartos_de_linea" USING btree ("linea_id",coalesce("tarjeta_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "repartos_de_linea_recibo_idx" ON "planilla"."repartos_de_linea" USING btree ("recibo_id","localidad_id","grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "repartos_de_linea_tarjeta_idx" ON "planilla"."repartos_de_linea" USING btree ("tarjeta_id") WHERE "planilla"."repartos_de_linea"."tarjeta_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."costos_de_recibo" ADD CONSTRAINT "costos_de_recibo_tarjeta_fk" FOREIGN KEY ("tarjeta_id","empresa_id") REFERENCES "planilla"."tarjetas_del_dia"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."repartos_de_linea" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."repartos_de_linea" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."repartos_de_linea" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));