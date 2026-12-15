CREATE TABLE "cultivos"."ajustes_de_renta_al_cerrar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cierre_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"contrato_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"rubro_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"valor_unitario" numeric(15, 6) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"cantidad_propuesta" numeric(14, 4) NOT NULL,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_de_renta_al_cerrar_uno_por_contrato" UNIQUE("cierre_id","contrato_id"),
	CONSTRAINT "ajustes_de_renta_al_cerrar_cantidad_valida" CHECK ("cultivos"."ajustes_de_renta_al_cerrar"."cantidad" <> 0),
	CONSTRAINT "ajustes_de_renta_al_cerrar_valor_valido" CHECK ("cultivos"."ajustes_de_renta_al_cerrar"."valor_unitario" > 0),
	CONSTRAINT "ajustes_de_renta_al_cerrar_monto_del_signo" CHECK ("cultivos"."ajustes_de_renta_al_cerrar"."monto" <> 0 and ("cultivos"."ajustes_de_renta_al_cerrar"."monto" > 0) = ("cultivos"."ajustes_de_renta_al_cerrar"."cantidad" > 0)),
	CONSTRAINT "ajustes_de_renta_al_cerrar_propuesta_valida" CHECK (("cultivos"."ajustes_de_renta_al_cerrar"."cantidad_propuesta" > 0) = ("cultivos"."ajustes_de_renta_al_cerrar"."cantidad" > 0) and abs("cultivos"."ajustes_de_renta_al_cerrar"."cantidad") <= abs("cultivos"."ajustes_de_renta_al_cerrar"."cantidad_propuesta")),
	CONSTRAINT "ajustes_de_renta_al_cerrar_motivo_si_baja" CHECK (("cultivos"."ajustes_de_renta_al_cerrar"."cantidad" = "cultivos"."ajustes_de_renta_al_cerrar"."cantidad_propuesta") = ("cultivos"."ajustes_de_renta_al_cerrar"."motivo" is null)),
	CONSTRAINT "ajustes_de_renta_al_cerrar_motivo_valido" CHECK (("cultivos"."ajustes_de_renta_al_cerrar"."motivo" is null or (char_length("cultivos"."ajustes_de_renta_al_cerrar"."motivo") between 1 and 300 and "cultivos"."ajustes_de_renta_al_cerrar"."motivo" = btrim("cultivos"."ajustes_de_renta_al_cerrar"."motivo"))))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_origen_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_rubro_de_su_origen";--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" DROP CONSTRAINT "costos_del_ciclo_signo_de_su_origen";--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "precios_de_referencia" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_cierre_fk" FOREIGN KEY ("cierre_id","empresa_id") REFERENCES "cultivos"."cierres_de_ciclo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_contrato_fk" FOREIGN KEY ("contrato_id","empresa_id","localidad_id") REFERENCES "parcelas"."contratos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_rubro_fk" FOREIGN KEY ("rubro_id","empresa_id") REFERENCES "cultivos"."rubros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_de_renta_al_cerrar_ciclo_idx" ON "cultivos"."ajustes_de_renta_al_cerrar" USING btree ("ciclo_id");--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_origen_valido" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'cosecha', 'perdida', 'liquidacion', 'traslado_a_activo', 'traslado_entre_ciclos', 'deterioro_del_ciclo', 'ajuste_de_renta'));--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_rubro_de_su_origen" CHECK (("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'liquidacion', 'traslado_a_activo', 'deterioro_del_ciclo')) = ("cultivos"."costos_del_ciclo"."rubro_id" is null));--> statement-breakpoint
ALTER TABLE "cultivos"."costos_del_ciclo" ADD CONSTRAINT "costos_del_ciclo_signo_de_su_origen" CHECK ("cultivos"."costos_del_ciclo"."origen" in ('recalculo_de_insumos', 'liquidacion', 'traslado_entre_ciclos', 'deterioro_del_ciclo', 'ajuste_de_renta') or ("cultivos"."costos_del_ciclo"."monto" > 0) = ("cultivos"."costos_del_ciclo"."es_reversa" = ("cultivos"."costos_del_ciclo"."origen" in ('cosecha', 'perdida', 'traslado_a_activo'))));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."ajustes_de_renta_al_cerrar" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."ajustes_de_renta_al_cerrar" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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