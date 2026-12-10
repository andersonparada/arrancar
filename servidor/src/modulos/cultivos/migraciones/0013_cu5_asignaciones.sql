CREATE TABLE "cultivos"."asignaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"fecha_del_origen" date NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid,
	"rubro_id" uuid NOT NULL,
	"origen" text NOT NULL,
	"linea_de_documento_id" uuid,
	"documento_de_compra_id" uuid,
	"movimiento_bancario_id" uuid,
	"concepto_de_gasto_id" uuid,
	"concepto_bancario_id" uuid,
	"monto" numeric(14, 2) NOT NULL,
	"observaciones" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "asignaciones_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "asignaciones_estado_valido" CHECK ("cultivos"."asignaciones"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "asignaciones_numero_valido" CHECK ("cultivos"."asignaciones"."numero" > 0),
	CONSTRAINT "asignaciones_monto_positivo" CHECK ("cultivos"."asignaciones"."monto" > 0),
	CONSTRAINT "asignaciones_origen_valido" CHECK ("cultivos"."asignaciones"."origen" in ('linea_de_compra', 'movimiento_bancario')),
	CONSTRAINT "asignaciones_llaves_de_su_origen" CHECK (("cultivos"."asignaciones"."origen" = 'linea_de_compra' and "cultivos"."asignaciones"."linea_de_documento_id" is not null and "cultivos"."asignaciones"."documento_de_compra_id" is not null
        and "cultivos"."asignaciones"."concepto_de_gasto_id" is not null and "cultivos"."asignaciones"."movimiento_bancario_id" is null and "cultivos"."asignaciones"."concepto_bancario_id" is null)
      or ("cultivos"."asignaciones"."origen" = 'movimiento_bancario' and "cultivos"."asignaciones"."movimiento_bancario_id" is not null and "cultivos"."asignaciones"."concepto_bancario_id" is not null
        and "cultivos"."asignaciones"."linea_de_documento_id" is null and "cultivos"."asignaciones"."documento_de_compra_id" is null and "cultivos"."asignaciones"."concepto_de_gasto_id" is null)),
	CONSTRAINT "asignaciones_observaciones_validas" CHECK (("cultivos"."asignaciones"."observaciones" is null or (char_length("cultivos"."asignaciones"."observaciones") between 1 and 300 and "cultivos"."asignaciones"."observaciones" = btrim("cultivos"."asignaciones"."observaciones")))),
	CONSTRAINT "asignaciones_anulacion_completa" CHECK (("cultivos"."asignaciones"."estado" = 'anulada') = ("cultivos"."asignaciones"."anulado_en" is not null) and ("cultivos"."asignaciones"."anulado_en" is not null) = ("cultivos"."asignaciones"."anulado_por" is not null) and ("cultivos"."asignaciones"."anulado_por" is not null) = ("cultivos"."asignaciones"."motivo_de_anulacion" is not null)),
	CONSTRAINT "asignaciones_motivo_de_anulacion_rango" CHECK ("cultivos"."asignaciones"."motivo_de_anulacion" is null or char_length("cultivos"."asignaciones"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "asignaciones_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."asignaciones"."estado" = 'anulada') = ("cultivos"."asignaciones"."fecha_de_anulacion" is not null)),
	CONSTRAINT "asignaciones_fecha_de_anulacion_valida" CHECK ("cultivos"."asignaciones"."fecha_de_anulacion" is null or "cultivos"."asignaciones"."fecha_de_anulacion" >= "cultivos"."asignaciones"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_linea_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_movimiento_fk" FOREIGN KEY ("movimiento_bancario_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_concepto_de_gasto_fk" FOREIGN KEY ("concepto_de_gasto_id","empresa_id") REFERENCES "libro_de_compras"."conceptos_de_gasto"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."asignaciones" ADD CONSTRAINT "asignaciones_concepto_bancario_fk" FOREIGN KEY ("concepto_bancario_id","empresa_id") REFERENCES "bancos"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asignaciones_linea_idx" ON "cultivos"."asignaciones" USING btree ("linea_de_documento_id") WHERE "cultivos"."asignaciones"."estado" = 'vigente' and "cultivos"."asignaciones"."linea_de_documento_id" is not null;--> statement-breakpoint
CREATE INDEX "asignaciones_movimiento_idx" ON "cultivos"."asignaciones" USING btree ("movimiento_bancario_id") WHERE "cultivos"."asignaciones"."estado" = 'vigente' and "cultivos"."asignaciones"."movimiento_bancario_id" is not null;--> statement-breakpoint
CREATE INDEX "asignaciones_ciclo_fecha_idx" ON "cultivos"."asignaciones" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "asignaciones_bolsa_idx" ON "cultivos"."asignaciones" USING btree ("localidad_id","fecha") WHERE "cultivos"."asignaciones"."ciclo_id" is null;--> statement-breakpoint
CREATE INDEX "asignaciones_rubro_idx" ON "cultivos"."asignaciones" USING btree ("rubro_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."asignaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."asignaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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