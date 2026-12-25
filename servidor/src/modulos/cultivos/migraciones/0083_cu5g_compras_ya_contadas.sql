CREATE TABLE "cultivos"."compras_ya_contadas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"linea_de_documento_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"concepto_de_gasto_id" uuid NOT NULL,
	"fecha_del_origen" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"iva_no_acreditable" numeric(14, 2) DEFAULT '0' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "compras_ya_contadas_estado_valido" CHECK ("cultivos"."compras_ya_contadas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "compras_ya_contadas_monto_positivo" CHECK ("cultivos"."compras_ya_contadas"."monto" > 0),
	CONSTRAINT "compras_ya_contadas_iva_no_acreditable_valido" CHECK ("cultivos"."compras_ya_contadas"."iva_no_acreditable" >= 0 and "cultivos"."compras_ya_contadas"."iva_no_acreditable" <= "cultivos"."compras_ya_contadas"."monto"),
	CONSTRAINT "compras_ya_contadas_anulacion_completa" CHECK (("cultivos"."compras_ya_contadas"."estado" = 'anulada') = ("cultivos"."compras_ya_contadas"."anulado_en" is not null) and ("cultivos"."compras_ya_contadas"."anulado_en" is not null) = ("cultivos"."compras_ya_contadas"."anulado_por" is not null) and ("cultivos"."compras_ya_contadas"."anulado_por" is not null) = ("cultivos"."compras_ya_contadas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "compras_ya_contadas_motivo_de_anulacion_rango" CHECK ("cultivos"."compras_ya_contadas"."motivo_de_anulacion" is null or char_length("cultivos"."compras_ya_contadas"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "compras_ya_contadas_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."compras_ya_contadas"."estado" = 'anulada') = ("cultivos"."compras_ya_contadas"."fecha_de_anulacion" is not null)),
	CONSTRAINT "compras_ya_contadas_fecha_de_anulacion_valida" CHECK ("cultivos"."compras_ya_contadas"."fecha_de_anulacion" is null or "cultivos"."compras_ya_contadas"."fecha_de_anulacion" >= "cultivos"."compras_ya_contadas"."fecha_del_origen")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."compras_ya_contadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."compras_ya_contadas" ADD CONSTRAINT "compras_ya_contadas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."compras_ya_contadas" ADD CONSTRAINT "compras_ya_contadas_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."compras_ya_contadas" ADD CONSTRAINT "compras_ya_contadas_linea_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."compras_ya_contadas" ADD CONSTRAINT "compras_ya_contadas_concepto_fk" FOREIGN KEY ("concepto_de_gasto_id","empresa_id") REFERENCES "libro_de_compras"."conceptos_de_gasto"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "compras_ya_contadas_linea_idx" ON "cultivos"."compras_ya_contadas" USING btree ("linea_de_documento_id");--> statement-breakpoint
CREATE INDEX "compras_ya_contadas_documento_idx" ON "cultivos"."compras_ya_contadas" USING btree ("documento_de_compra_id");--> statement-breakpoint
CREATE INDEX "compras_ya_contadas_ciclo_idx" ON "cultivos"."compras_ya_contadas" USING btree ("ciclo_id");--> statement-breakpoint
CREATE INDEX "compras_ya_contadas_concepto_idx" ON "cultivos"."compras_ya_contadas" USING btree ("concepto_de_gasto_id");--> statement-breakpoint
CREATE INDEX "compras_ya_contadas_empresa_idx" ON "cultivos"."compras_ya_contadas" USING btree ("empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."compras_ya_contadas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."compras_ya_contadas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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