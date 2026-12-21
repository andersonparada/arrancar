CREATE TABLE "cultivos"."cierres_de_ciclo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"costo_real" numeric(14, 2) NOT NULL,
	"costo_provisional" numeric(14, 2) NOT NULL,
	"perdidas" numeric(14, 2) NOT NULL,
	"diferencia" numeric(14, 2) NOT NULL,
	"ajustado" numeric(14, 2) NOT NULL,
	"deterioro" numeric(14, 2) DEFAULT '0' NOT NULL,
	"absorbido" numeric(14, 2) DEFAULT '0' NOT NULL,
	"a_resultados" numeric(14, 2) DEFAULT '0' NOT NULL,
	"documento_adicional_id" uuid,
	"documento_de_rebaja_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cierres_de_ciclo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cierres_de_ciclo_estado_valido" CHECK ("cultivos"."cierres_de_ciclo"."estado" in ('vigente', 'revertido')),
	CONSTRAINT "cierres_de_ciclo_diferencia_valida" CHECK ("cultivos"."cierres_de_ciclo"."diferencia" = "cultivos"."cierres_de_ciclo"."costo_real" - "cultivos"."cierres_de_ciclo"."costo_provisional" - "cultivos"."cierres_de_ciclo"."perdidas"),
	CONSTRAINT "cierres_de_ciclo_montos_validos" CHECK ("cultivos"."cierres_de_ciclo"."costo_real" >= 0 and "cultivos"."cierres_de_ciclo"."costo_provisional" >= 0 and "cultivos"."cierres_de_ciclo"."perdidas" >= 0),
	CONSTRAINT "cierres_de_ciclo_deterioro_valido" CHECK ("cultivos"."cierres_de_ciclo"."deterioro" >= 0),
	CONSTRAINT "cierres_de_ciclo_anulacion_completa" CHECK (("cultivos"."cierres_de_ciclo"."estado" = 'revertido') = ("cultivos"."cierres_de_ciclo"."anulado_en" is not null) and ("cultivos"."cierres_de_ciclo"."anulado_en" is not null) = ("cultivos"."cierres_de_ciclo"."anulado_por" is not null) and ("cultivos"."cierres_de_ciclo"."anulado_por" is not null) = ("cultivos"."cierres_de_ciclo"."motivo_de_anulacion" is not null)),
	CONSTRAINT "cierres_de_ciclo_motivo_de_anulacion_rango" CHECK ("cultivos"."cierres_de_ciclo"."motivo_de_anulacion" is null or char_length("cultivos"."cierres_de_ciclo"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "cierres_de_ciclo_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."cierres_de_ciclo"."estado" = 'revertido') = ("cultivos"."cierres_de_ciclo"."fecha_de_anulacion" is not null)),
	CONSTRAINT "cierres_de_ciclo_fecha_de_anulacion_valida" CHECK ("cultivos"."cierres_de_ciclo"."fecha_de_anulacion" is null or "cultivos"."cierres_de_ciclo"."fecha_de_anulacion" >= "cultivos"."cierres_de_ciclo"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_adicional_fk" FOREIGN KEY ("documento_adicional_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_rebaja_fk" FOREIGN KEY ("documento_de_rebaja_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cierres_de_ciclo_uno_vigente_por_ciclo" ON "cultivos"."cierres_de_ciclo" USING btree ("ciclo_id") WHERE "cultivos"."cierres_de_ciclo"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "cierres_de_ciclo_ciclo_idx" ON "cultivos"."cierres_de_ciclo" USING btree ("ciclo_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."cierres_de_ciclo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."cierres_de_ciclo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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