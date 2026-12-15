CREATE TABLE "cultivos"."ajustes_de_division" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"division_id" uuid NOT NULL,
	"fila_causante_id" uuid NOT NULL,
	"ajuste_anterior_id" uuid,
	"fecha" date NOT NULL,
	"fecha_del_hecho" date NOT NULL,
	"tratamiento" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_de_division_hecho_unico" UNIQUE("division_id","fila_causante_id"),
	CONSTRAINT "ajustes_de_division_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "ajustes_de_division_hecho_no_posterior" CHECK ("cultivos"."ajustes_de_division"."fecha_del_hecho" <= "cultivos"."ajustes_de_division"."fecha"),
	CONSTRAINT "ajustes_de_division_tratamiento_valido" CHECK ("cultivos"."ajustes_de_division"."tratamiento" in ('al_ciclo', 'a_variacion')),
	CONSTRAINT "ajustes_de_division_monto_valido" CHECK ("cultivos"."ajustes_de_division"."monto" <> 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."renglones_de_ajuste_de_division" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ajuste_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_ajuste_de_division_rubro_unico" UNIQUE("ajuste_id","rubro_id"),
	CONSTRAINT "renglones_de_ajuste_de_division_monto_valido" CHECK ("cultivos"."renglones_de_ajuste_de_division"."monto" <> 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_ajuste_de_division" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- `fecha_del_hecho` de las filas que ya existen (CU-6e): la corre el dueño, sin RLS. Si alguna fila rompiera el check, la migración falla a propósito.
ALTER TABLE "cultivos"."costos_del_ciclo" ADD COLUMN "fecha_del_hecho" date;--> statement-breakpoint
UPDATE "cultivos"."costos_del_ciclo" SET "fecha_del_hecho" = "fecha" WHERE NOT "es_reversa" AND "origen" <> 'recalculo_de_insumos';--> statement-breakpoint
UPDATE "cultivos"."costos_del_ciclo" c SET "fecha_del_hecho" = a."fecha"
  FROM "cultivos"."recalculos_de_insumos" r JOIN "cultivos"."aplicaciones" a ON a."id" = r."aplicacion_id"
 WHERE c."origen" = 'recalculo_de_insumos' AND c."origen_id" = r."id";--> statement-breakpoint
UPDATE "cultivos"."costos_del_ciclo" c SET "fecha_del_hecho" = o."fecha_del_hecho"
  FROM "cultivos"."costos_del_ciclo" o
 WHERE c."es_reversa" AND c."origen" <> 'recalculo_de_insumos' AND NOT o."es_reversa"
   AND o."origen" = c."origen" AND o."origen_id" = c."origen_id" AND o."ciclo_id" = c."ciclo_id";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ALTER COLUMN "fecha_del_hecho" SET NOT NULL;--> statement-breakpoint
-- Destino de la llave de los ajustes: va antes de las llaves que lo usan.
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id");--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ADD COLUMN "politica_de_costo_tardio" text DEFAULT 'repartir' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_division_fk" FOREIGN KEY ("division_id","empresa_id","localidad_id") REFERENCES "cultivos"."divisiones_de_ciclo"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_causante_fk" FOREIGN KEY ("fila_causante_id","empresa_id","localidad_id") REFERENCES "cultivos"."costos_del_ciclo"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_anterior_fk" FOREIGN KEY ("ajuste_anterior_id","empresa_id","localidad_id") REFERENCES "cultivos"."ajustes_de_division"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_ajuste_de_division" ADD CONSTRAINT "renglones_de_ajuste_de_division_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_ajuste_de_division" ADD CONSTRAINT "renglones_de_ajuste_de_division_ajuste_fk" FOREIGN KEY ("ajuste_id","empresa_id","localidad_id") REFERENCES "cultivos"."ajustes_de_division"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_ajuste_de_division" ADD CONSTRAINT "renglones_de_ajuste_de_division_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_de_division_causante_idx" ON "cultivos"."ajustes_de_division" USING btree ("fila_causante_id");--> statement-breakpoint
CREATE INDEX "ajustes_de_division_anterior_idx" ON "cultivos"."ajustes_de_division" USING btree ("ajuste_anterior_id") WHERE "cultivos"."ajustes_de_division"."ajuste_anterior_id" is not null;--> statement-breakpoint
CREATE INDEX "renglones_de_ajuste_de_division_rubro_idx" ON "cultivos"."renglones_de_ajuste_de_division" USING btree ("rubro_id");--> statement-breakpoint
CREATE INDEX "costos_del_ciclo_ciclo_rubro_hecho_idx" ON "cultivos"."costos_del_ciclo" USING btree ("ciclo_id","rubro_id","fecha_del_hecho");--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_hecho_no_posterior" CHECK ("cultivos"."costos_del_ciclo"."fecha_del_hecho" <= "cultivos"."costos_del_ciclo"."fecha");--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ADD CONSTRAINT "divisiones_de_ciclo_politica_valida" CHECK ("cultivos"."divisiones_de_ciclo"."politica_de_costo_tardio" in ('repartir', 'al_origen'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."ajustes_de_division" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."ajustes_de_division" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."renglones_de_ajuste_de_division" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."renglones_de_ajuste_de_division" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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