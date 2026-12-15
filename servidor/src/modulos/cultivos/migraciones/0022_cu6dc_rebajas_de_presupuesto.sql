CREATE TABLE "cultivos"."rebajas_de_presupuesto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"division_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"renglon_id" uuid NOT NULL,
	"renglon_nuevo_id" uuid,
	"rubro_id" uuid NOT NULL,
	"tipo_de_labor_id" uuid,
	"articulo_id" uuid,
	"concepto" text NOT NULL,
	"mes" date NOT NULL,
	"unidad" text,
	"costo_unitario" numeric(15, 6),
	"cantidad_rebajada" numeric(14, 4),
	"monto_rebajado" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "rebajas_de_presupuesto_renglon_unico" UNIQUE("division_id","renglon_id"),
	CONSTRAINT "rebajas_de_presupuesto_monto_valido" CHECK ("cultivos"."rebajas_de_presupuesto"."monto_rebajado" >= 0),
	CONSTRAINT "rebajas_de_presupuesto_cantidad_valida" CHECK ("cultivos"."rebajas_de_presupuesto"."cantidad_rebajada" is null or "cultivos"."rebajas_de_presupuesto"."cantidad_rebajada" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ADD CONSTRAINT "rebajas_de_presupuesto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ADD CONSTRAINT "rebajas_de_presupuesto_division_fk" FOREIGN KEY ("division_id","empresa_id","localidad_id") REFERENCES "cultivos"."divisiones_de_ciclo"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ADD CONSTRAINT "rebajas_de_presupuesto_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ADD CONSTRAINT "rebajas_de_presupuesto_tipo_de_labor_fk" FOREIGN KEY ("tipo_de_labor_id","empresa_id") REFERENCES "cultivos"."tipos_de_labor"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."rebajas_de_presupuesto" ADD CONSTRAINT "rebajas_de_presupuesto_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rebajas_de_presupuesto_renglon_idx" ON "cultivos"."rebajas_de_presupuesto" USING btree ("renglon_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."rebajas_de_presupuesto" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."rebajas_de_presupuesto" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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