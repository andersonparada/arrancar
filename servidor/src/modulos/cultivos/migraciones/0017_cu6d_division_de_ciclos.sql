CREATE TABLE "cultivos"."divisiones_de_ciclo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_de_origen_id" uuid NOT NULL,
	"ciclo_nuevo_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"area_trasladada_m_2" numeric(14, 2) NOT NULL,
	"area_del_origen_m_2" numeric(14, 2) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "divisiones_de_ciclo_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "divisiones_de_ciclo_estado_valido" CHECK ("cultivos"."divisiones_de_ciclo"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "divisiones_de_ciclo_ciclos_distintos" CHECK ("cultivos"."divisiones_de_ciclo"."ciclo_de_origen_id" <> "cultivos"."divisiones_de_ciclo"."ciclo_nuevo_id"),
	CONSTRAINT "divisiones_de_ciclo_area_valida" CHECK ("cultivos"."divisiones_de_ciclo"."area_trasladada_m_2" > 0 and "cultivos"."divisiones_de_ciclo"."area_trasladada_m_2" < "cultivos"."divisiones_de_ciclo"."area_del_origen_m_2"),
	CONSTRAINT "divisiones_de_ciclo_monto_valido" CHECK ("cultivos"."divisiones_de_ciclo"."monto" >= 0),
	CONSTRAINT "divisiones_de_ciclo_anulacion_completa" CHECK (("cultivos"."divisiones_de_ciclo"."estado" = 'anulada') = ("cultivos"."divisiones_de_ciclo"."anulado_en" is not null) and ("cultivos"."divisiones_de_ciclo"."anulado_en" is not null) = ("cultivos"."divisiones_de_ciclo"."anulado_por" is not null) and ("cultivos"."divisiones_de_ciclo"."anulado_por" is not null) = ("cultivos"."divisiones_de_ciclo"."motivo_de_anulacion" is not null)),
	CONSTRAINT "divisiones_de_ciclo_motivo_de_anulacion_rango" CHECK ("cultivos"."divisiones_de_ciclo"."motivo_de_anulacion" is null or char_length("cultivos"."divisiones_de_ciclo"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "divisiones_de_ciclo_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."divisiones_de_ciclo"."estado" = 'anulada') = ("cultivos"."divisiones_de_ciclo"."fecha_de_anulacion" is not null)),
	CONSTRAINT "divisiones_de_ciclo_fecha_de_anulacion_valida" CHECK ("cultivos"."divisiones_de_ciclo"."fecha_de_anulacion" is null or "cultivos"."divisiones_de_ciclo"."fecha_de_anulacion" >= "cultivos"."divisiones_de_ciclo"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."renglones_de_division" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"division_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_division_rubro_unico" UNIQUE("division_id","rubro_id"),
	CONSTRAINT "renglones_de_division_monto_positivo" CHECK ("cultivos"."renglones_de_division"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_division" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_origen_unico";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_origen_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_signo_de_su_origen";--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ADD CONSTRAINT "divisiones_de_ciclo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ADD CONSTRAINT "divisiones_de_ciclo_origen_fk" FOREIGN KEY ("ciclo_de_origen_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."divisiones_de_ciclo" ADD CONSTRAINT "divisiones_de_ciclo_nuevo_fk" FOREIGN KEY ("ciclo_nuevo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_division" ADD CONSTRAINT "renglones_de_division_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_division" ADD CONSTRAINT "renglones_de_division_division_fk" FOREIGN KEY ("division_id","empresa_id","localidad_id") REFERENCES "cultivos"."divisiones_de_ciclo"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_division" ADD CONSTRAINT "renglones_de_division_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "divisiones_de_ciclo_una_vigente_por_nuevo" ON "cultivos"."divisiones_de_ciclo" USING btree ("ciclo_nuevo_id") WHERE "cultivos"."divisiones_de_ciclo"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "divisiones_de_ciclo_origen_idx" ON "cultivos"."divisiones_de_ciclo" USING btree ("ciclo_de_origen_id");--> statement-breakpoint
CREATE INDEX "renglones_de_division_rubro_idx" ON "cultivos"."renglones_de_division" USING btree ("rubro_id");--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_origen_unico" UNIQUE("origen","origen_id","ciclo_id","es_reversa");--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_origen_valido" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'cosecha', 'perdida', 'liquidacion', 'traslado_a_activo', 'traslado_entre_ciclos'));--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_signo_de_su_origen" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('recalculo_de_insumos', 'liquidacion', 'traslado_entre_ciclos') or ("cultivos"."costos_del_ciclo"."monto" > 0) = ("cultivos"."costos_del_ciclo"."es_reversa" = ("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'traslado_a_activo'))));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."divisiones_de_ciclo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."divisiones_de_ciclo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."renglones_de_division" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."renglones_de_division" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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

-- Dividir un ciclo mueve costo de un ciclo a otro: su auditoría no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.divisiones-de-ciclo', 'Divisiones de ciclo: pasan costo acumulado de un ciclo a otro y sostienen el costo de producción (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
