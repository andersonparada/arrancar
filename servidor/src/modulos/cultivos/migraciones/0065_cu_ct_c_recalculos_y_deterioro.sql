CREATE TABLE "cultivos"."deterioro_por_salida" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"cierre_id" uuid NOT NULL,
	"movimiento_de_entrada_id" uuid NOT NULL,
	"movimiento_de_salida_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "deterioro_por_salida_unico" UNIQUE("cierre_id","movimiento_de_entrada_id","movimiento_de_salida_id"),
	CONSTRAINT "deterioro_por_salida_monto_valido" CHECK ("cultivos"."deterioro_por_salida"."monto" > 0),
	CONSTRAINT "deterioro_por_salida_distintos" CHECK ("cultivos"."deterioro_por_salida"."movimiento_de_entrada_id" <> "cultivos"."deterioro_por_salida"."movimiento_de_salida_id")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."deterioro_por_salida" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" DROP CONSTRAINT "recalculos_de_insumos_evento_unico";--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" DROP CONSTRAINT "recalculos_de_insumos_tratamiento_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ALTER COLUMN "evento_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD COLUMN "documento_de_costo_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD COLUMN "restituye_a_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."deterioro_por_salida" ADD CONSTRAINT "deterioro_por_salida_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id");--> statement-breakpoint
ALTER TABLE "cultivos"."deterioro_por_salida" ADD CONSTRAINT "deterioro_por_salida_cierre_fk" FOREIGN KEY ("cierre_id","empresa_id","localidad_id") REFERENCES "cultivos"."cierres_de_ciclo"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."deterioro_por_salida" ADD CONSTRAINT "deterioro_por_salida_entrada_fk" FOREIGN KEY ("movimiento_de_entrada_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."deterioro_por_salida" ADD CONSTRAINT "deterioro_por_salida_salida_fk" FOREIGN KEY ("movimiento_de_salida_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deterioro_por_salida_entrada_idx" ON "cultivos"."deterioro_por_salida" USING btree ("movimiento_de_entrada_id");--> statement-breakpoint
CREATE INDEX "deterioro_por_salida_salida_idx" ON "cultivos"."deterioro_por_salida" USING btree ("movimiento_de_salida_id");--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_documento_fk" FOREIGN KEY ("documento_de_costo_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_restituye_fk" FOREIGN KEY ("restituye_a_id","empresa_id","localidad_id") REFERENCES "cultivos"."recalculos_de_insumos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recalculos_de_insumos_costo_unico" ON "cultivos"."recalculos_de_insumos" USING btree ("movimiento_id","evento_id") WHERE "cultivos"."recalculos_de_insumos"."documento_de_costo_id" is null and "cultivos"."recalculos_de_insumos"."restituye_a_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "recalculos_de_insumos_restituye_unico" ON "cultivos"."recalculos_de_insumos" USING btree ("restituye_a_id") WHERE "cultivos"."recalculos_de_insumos"."restituye_a_id" is not null;--> statement-breakpoint
CREATE INDEX "recalculos_de_insumos_documento_idx" ON "cultivos"."recalculos_de_insumos" USING btree ("documento_de_costo_id","movimiento_id") WHERE "cultivos"."recalculos_de_insumos"."documento_de_costo_id" is not null;--> statement-breakpoint
CREATE INDEX "recalculos_de_insumos_movimiento_idx" ON "cultivos"."recalculos_de_insumos" USING btree ("movimiento_id");--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_restitucion_valida" CHECK (("cultivos"."recalculos_de_insumos"."restituye_a_id" is not null) = ("cultivos"."recalculos_de_insumos"."tratamiento" = 'desde_variacion'));--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_evento_valido" CHECK ("cultivos"."recalculos_de_insumos"."restituye_a_id" is null or "cultivos"."recalculos_de_insumos"."evento_id" is null);--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_tratamiento_valido" CHECK ("cultivos"."recalculos_de_insumos"."tratamiento" in ('al_ciclo', 'a_variacion', 'desde_variacion'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."deterioro_por_salida" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."deterioro_por_salida" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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