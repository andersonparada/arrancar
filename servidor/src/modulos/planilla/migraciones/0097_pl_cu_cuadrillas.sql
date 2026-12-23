CREATE TABLE "planilla"."asistentes_de_jornada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"jornada_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"jornales" numeric(4, 2) NOT NULL,
	"unidades" numeric(10, 2),
	"se_paga_por" text NOT NULL,
	"alta_en_el_reparto" boolean DEFAULT false NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "asistentes_de_jornada_origen_unico" UNIQUE("id","jornada_id","trabajador_id","empresa_id"),
	CONSTRAINT "asistentes_de_jornada_cantidades_validas" CHECK ("planilla"."asistentes_de_jornada"."jornales" in (0.5, 1) and ("planilla"."asistentes_de_jornada"."unidades" is null or "planilla"."asistentes_de_jornada"."unidades" > 0)),
	CONSTRAINT "asistentes_de_jornada_pago_valido" CHECK ("planilla"."asistentes_de_jornada"."se_paga_por" in ('dia', 'tarea', 'dia_y_tarea', 'sueldo') and ("planilla"."asistentes_de_jornada"."se_paga_por" in ('dia', 'sueldo') or "planilla"."asistentes_de_jornada"."unidades" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."asistentes_de_jornada" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."cuadrillas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"nombre" text NOT NULL,
	"clase" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"puesto_id" uuid,
	"encargado_trabajador_id" uuid,
	"concepto_de_unidades_id" uuid,
	"unidad" text,
	"descripcion_del_hecho" text,
	"contratista_tercero_id" uuid,
	"numero_patronal_del_contratista" text,
	"contrato_escrito" boolean,
	"medios_propios" boolean,
	"empresa_dirige_el_trabajo" boolean,
	"documento_de_cobro" text,
	"tarifa_diaria" numeric(14, 2),
	"tarifa_por_unidad" numeric(14, 4),
	"vigente_desde" date NOT NULL,
	"vigente_hasta" date,
	"estado" text DEFAULT 'abierta' NOT NULL,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cuadrillas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cuadrillas_id_clase_empresa_unico" UNIQUE("id","clase","empresa_id"),
	CONSTRAINT "cuadrillas_nombre_rango" CHECK (char_length("planilla"."cuadrillas"."nombre") between 1 and 80 and "planilla"."cuadrillas"."nombre" = btrim("planilla"."cuadrillas"."nombre")),
	CONSTRAINT "cuadrillas_clase_valida" CHECK ("planilla"."cuadrillas"."clase" in ('propia', 'contratista')),
	CONSTRAINT "cuadrillas_estado_valido" CHECK ("planilla"."cuadrillas"."estado" in ('abierta', 'cerrada')),
	CONSTRAINT "cuadrillas_datos_de_propia" CHECK (("planilla"."cuadrillas"."clase" = 'propia') = ("planilla"."cuadrillas"."grupo_de_pago_id" is not null) and ("planilla"."cuadrillas"."clase" = 'propia') = ("planilla"."cuadrillas"."puesto_id" is not null) and ("planilla"."cuadrillas"."clase" = 'propia' or ("planilla"."cuadrillas"."encargado_trabajador_id" is null and "planilla"."cuadrillas"."concepto_de_unidades_id" is null and "planilla"."cuadrillas"."descripcion_del_hecho" is null)) and ("planilla"."cuadrillas"."concepto_de_unidades_id" is null or "planilla"."cuadrillas"."unidad" is not null)),
	CONSTRAINT "cuadrillas_datos_de_contratista" CHECK (("planilla"."cuadrillas"."clase" = 'contratista') = ("planilla"."cuadrillas"."contratista_tercero_id" is not null) and ("planilla"."cuadrillas"."clase" = 'contratista') = ("planilla"."cuadrillas"."contrato_escrito" is not null) and ("planilla"."cuadrillas"."clase" = 'contratista') = ("planilla"."cuadrillas"."medios_propios" is not null) and ("planilla"."cuadrillas"."clase" = 'contratista') = ("planilla"."cuadrillas"."empresa_dirige_el_trabajo" is not null) and ("planilla"."cuadrillas"."clase" = 'contratista') = ("planilla"."cuadrillas"."documento_de_cobro" is not null) and ("planilla"."cuadrillas"."clase" = 'contratista' or ("planilla"."cuadrillas"."numero_patronal_del_contratista" is null and "planilla"."cuadrillas"."tarifa_diaria" is null and "planilla"."cuadrillas"."tarifa_por_unidad" is null))),
	CONSTRAINT "cuadrillas_tarifas_validas" CHECK (("planilla"."cuadrillas"."tarifa_diaria" is null or "planilla"."cuadrillas"."tarifa_diaria" > 0) and ("planilla"."cuadrillas"."tarifa_por_unidad" is null or ("planilla"."cuadrillas"."tarifa_por_unidad" > 0 and "planilla"."cuadrillas"."unidad" is not null))),
	CONSTRAINT "cuadrillas_numero_patronal_valido" CHECK ("planilla"."cuadrillas"."numero_patronal_del_contratista" is null or "planilla"."cuadrillas"."numero_patronal_del_contratista" ~ '^[0-9]{1,12}$'),
	CONSTRAINT "cuadrillas_documento_de_cobro_valido" CHECK ("planilla"."cuadrillas"."documento_de_cobro" is null or "planilla"."cuadrillas"."documento_de_cobro" in ('factura', 'factura_especial')),
	CONSTRAINT "cuadrillas_textos_validos" CHECK (("planilla"."cuadrillas"."unidad" is null or (char_length("planilla"."cuadrillas"."unidad") between 1 and 30 and "planilla"."cuadrillas"."unidad" = btrim("planilla"."cuadrillas"."unidad"))) and ("planilla"."cuadrillas"."observaciones" is null or (char_length("planilla"."cuadrillas"."observaciones") between 1 and 300 and "planilla"."cuadrillas"."observaciones" = btrim("planilla"."cuadrillas"."observaciones"))) and ("planilla"."cuadrillas"."descripcion_del_hecho" is null or char_length("planilla"."cuadrillas"."descripcion_del_hecho") between 10 and 300)),
	CONSTRAINT "cuadrillas_vigencia_valida" CHECK ("planilla"."cuadrillas"."vigente_hasta" is null or "planilla"."cuadrillas"."vigente_hasta" >= "planilla"."cuadrillas"."vigente_desde"),
	CONSTRAINT "cuadrillas_cerrada_con_fin" CHECK ("planilla"."cuadrillas"."estado" = 'abierta' or "planilla"."cuadrillas"."vigente_hasta" is not null)
);
--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."jornadas_de_cuadrilla" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuadrilla_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"fecha" date NOT NULL,
	"personas" smallint NOT NULL,
	"jornales" numeric(8, 2) NOT NULL,
	"unidades" numeric(12, 2),
	"unidad" text,
	"concepto_de_unidades_id" uuid,
	"tarifa_diaria" numeric(14, 2),
	"tarifa_por_unidad" numeric(14, 4),
	"origen" text DEFAULT 'manual' NOT NULL,
	"documento_de_origen_id" uuid,
	"repartida_en" timestamp with time zone,
	"repartida_por" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulada_en" timestamp with time zone,
	"anulada_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "jornadas_de_cuadrilla_ubicacion_unico" UNIQUE("id","localidad_id","grupo_de_pago_id","empresa_id"),
	CONSTRAINT "jornadas_de_cuadrilla_clase_valida" CHECK ("planilla"."jornadas_de_cuadrilla"."clase" in ('propia', 'contratista') and ("planilla"."jornadas_de_cuadrilla"."clase" = 'propia') = ("planilla"."jornadas_de_cuadrilla"."grupo_de_pago_id" is not null)),
	CONSTRAINT "jornadas_de_cuadrilla_cantidades_validas" CHECK ("planilla"."jornadas_de_cuadrilla"."personas" between 1 and 1000 and "planilla"."jornadas_de_cuadrilla"."jornales" > 0 and "planilla"."jornadas_de_cuadrilla"."jornales" <= "planilla"."jornadas_de_cuadrilla"."personas" and mod("planilla"."jornadas_de_cuadrilla"."jornales", 0.5) = 0 and ("planilla"."jornadas_de_cuadrilla"."unidades" is null or "planilla"."jornadas_de_cuadrilla"."unidades" > 0)),
	CONSTRAINT "jornadas_de_cuadrilla_propia_repartible" CHECK ("planilla"."jornadas_de_cuadrilla"."clase" <> 'propia' or ("planilla"."jornadas_de_cuadrilla"."personas" <= 200 and "planilla"."jornadas_de_cuadrilla"."jornales" >= "planilla"."jornadas_de_cuadrilla"."personas" * 0.5)),
	CONSTRAINT "jornadas_de_cuadrilla_unidades_completas" CHECK (("planilla"."jornadas_de_cuadrilla"."unidades" is null) = ("planilla"."jornadas_de_cuadrilla"."unidad" is null) and ("planilla"."jornadas_de_cuadrilla"."unidad" is null or (char_length("planilla"."jornadas_de_cuadrilla"."unidad") between 1 and 30 and "planilla"."jornadas_de_cuadrilla"."unidad" = btrim("planilla"."jornadas_de_cuadrilla"."unidad"))) and ("planilla"."jornadas_de_cuadrilla"."concepto_de_unidades_id" is not null) = ("planilla"."jornadas_de_cuadrilla"."clase" = 'propia' and "planilla"."jornadas_de_cuadrilla"."unidades" is not null)),
	CONSTRAINT "jornadas_de_cuadrilla_tarifas_de_contratista" CHECK (("planilla"."jornadas_de_cuadrilla"."clase" = 'contratista' or ("planilla"."jornadas_de_cuadrilla"."tarifa_diaria" is null and "planilla"."jornadas_de_cuadrilla"."tarifa_por_unidad" is null)) and ("planilla"."jornadas_de_cuadrilla"."tarifa_diaria" is null or "planilla"."jornadas_de_cuadrilla"."tarifa_diaria" > 0) and ("planilla"."jornadas_de_cuadrilla"."tarifa_por_unidad" is null or "planilla"."jornadas_de_cuadrilla"."tarifa_por_unidad" > 0)),
	CONSTRAINT "jornadas_de_cuadrilla_origen_valido" CHECK ("planilla"."jornadas_de_cuadrilla"."origen" in ('manual', 'cultivos', 'ganaderia') and ("planilla"."jornadas_de_cuadrilla"."origen" = 'manual') = ("planilla"."jornadas_de_cuadrilla"."documento_de_origen_id" is null)),
	CONSTRAINT "jornadas_de_cuadrilla_reparto_valido" CHECK (("planilla"."jornadas_de_cuadrilla"."repartida_en" is null) = ("planilla"."jornadas_de_cuadrilla"."repartida_por" is null) and ("planilla"."jornadas_de_cuadrilla"."repartida_en" is null or "planilla"."jornadas_de_cuadrilla"."clase" = 'propia')),
	CONSTRAINT "jornadas_de_cuadrilla_estado_valido" CHECK ("planilla"."jornadas_de_cuadrilla"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "jornadas_de_cuadrilla_anulacion_completa" CHECK (("planilla"."jornadas_de_cuadrilla"."estado" = 'anulada') = ("planilla"."jornadas_de_cuadrilla"."anulada_en" is not null) and ("planilla"."jornadas_de_cuadrilla"."anulada_en" is null) = ("planilla"."jornadas_de_cuadrilla"."anulada_por" is null) and ("planilla"."jornadas_de_cuadrilla"."anulada_en" is null) = ("planilla"."jornadas_de_cuadrilla"."motivo_de_anulacion" is null) and ("planilla"."jornadas_de_cuadrilla"."motivo_de_anulacion" is null or char_length("planilla"."jornadas_de_cuadrilla"."motivo_de_anulacion") between 1 and 300)),
	CONSTRAINT "jornadas_de_cuadrilla_observaciones_validas" CHECK (("planilla"."jornadas_de_cuadrilla"."observaciones" is null or (char_length("planilla"."jornadas_de_cuadrilla"."observaciones") between 1 and 300 and "planilla"."jornadas_de_cuadrilla"."observaciones" = btrim("planilla"."jornadas_de_cuadrilla"."observaciones"))))
);
--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" DROP CONSTRAINT "novedades_origen_valido";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "asistente_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."asistentes_de_jornada" ADD CONSTRAINT "asistentes_de_jornada_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."asistentes_de_jornada" ADD CONSTRAINT "asistentes_de_jornada_jornada_fk" FOREIGN KEY ("jornada_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."jornadas_de_cuadrilla"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."asistentes_de_jornada" ADD CONSTRAINT "asistentes_de_jornada_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_contratista_fk" FOREIGN KEY ("contratista_tercero_id","cuenta_id") REFERENCES "terceros"."terceros"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_puesto_fk" FOREIGN KEY ("puesto_id","empresa_id") REFERENCES "planilla"."puestos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_encargado_fk" FOREIGN KEY ("encargado_trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."cuadrillas" ADD CONSTRAINT "cuadrillas_concepto_de_unidades_fk" FOREIGN KEY ("concepto_de_unidades_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_repartida_por_usuarios_id_fk" FOREIGN KEY ("repartida_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_anulada_por_usuarios_id_fk" FOREIGN KEY ("anulada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_cuadrilla_fk" FOREIGN KEY ("cuadrilla_id","clase","empresa_id") REFERENCES "planilla"."cuadrillas"("id","clase","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."jornadas_de_cuadrilla" ADD CONSTRAINT "jornadas_de_cuadrilla_concepto_de_unidades_fk" FOREIGN KEY ("concepto_de_unidades_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "asistentes_de_jornada_persona_unica" ON "planilla"."asistentes_de_jornada" USING btree ("jornada_id","trabajador_id") WHERE "planilla"."asistentes_de_jornada"."vigente";--> statement-breakpoint
CREATE INDEX "asistentes_de_jornada_jornada_idx" ON "planilla"."asistentes_de_jornada" USING btree ("jornada_id");--> statement-breakpoint
CREATE INDEX "asistentes_de_jornada_trabajador_idx" ON "planilla"."asistentes_de_jornada" USING btree ("trabajador_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cuadrillas_nombre_unico" ON "planilla"."cuadrillas" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "cuadrillas_estado_idx" ON "planilla"."cuadrillas" USING btree ("empresa_id","estado");--> statement-breakpoint
CREATE INDEX "cuadrillas_localidad_idx" ON "planilla"."cuadrillas" USING btree ("localidad_id");--> statement-breakpoint
CREATE INDEX "cuadrillas_grupo_idx" ON "planilla"."cuadrillas" USING btree ("grupo_de_pago_id") WHERE "planilla"."cuadrillas"."grupo_de_pago_id" is not null;--> statement-breakpoint
CREATE INDEX "cuadrillas_puesto_idx" ON "planilla"."cuadrillas" USING btree ("puesto_id") WHERE "planilla"."cuadrillas"."puesto_id" is not null;--> statement-breakpoint
CREATE INDEX "cuadrillas_encargado_idx" ON "planilla"."cuadrillas" USING btree ("encargado_trabajador_id") WHERE "planilla"."cuadrillas"."encargado_trabajador_id" is not null;--> statement-breakpoint
CREATE INDEX "cuadrillas_concepto_de_unidades_idx" ON "planilla"."cuadrillas" USING btree ("concepto_de_unidades_id") WHERE "planilla"."cuadrillas"."concepto_de_unidades_id" is not null;--> statement-breakpoint
CREATE INDEX "cuadrillas_contratista_idx" ON "planilla"."cuadrillas" USING btree ("contratista_tercero_id") WHERE "planilla"."cuadrillas"."contratista_tercero_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "jornadas_de_cuadrilla_origen_unico" ON "planilla"."jornadas_de_cuadrilla" USING btree ("empresa_id","origen","documento_de_origen_id","cuadrilla_id") WHERE "planilla"."jornadas_de_cuadrilla"."estado" = 'vigente' and "planilla"."jornadas_de_cuadrilla"."documento_de_origen_id" is not null;--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_cuadrilla_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("cuadrilla_id","fecha");--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_localidad_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_fecha_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_grupo_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("grupo_de_pago_id","fecha") WHERE "planilla"."jornadas_de_cuadrilla"."grupo_de_pago_id" is not null;--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_concepto_de_unidades_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("concepto_de_unidades_id") WHERE "planilla"."jornadas_de_cuadrilla"."concepto_de_unidades_id" is not null;--> statement-breakpoint
CREATE INDEX "jornadas_de_cuadrilla_sin_repartir_idx" ON "planilla"."jornadas_de_cuadrilla" USING btree ("grupo_de_pago_id","fecha") WHERE "planilla"."jornadas_de_cuadrilla"."clase" = 'propia' and "planilla"."jornadas_de_cuadrilla"."estado" = 'vigente' and "planilla"."jornadas_de_cuadrilla"."repartida_en" is null;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_asistente_fk" FOREIGN KEY ("asistente_id","documento_de_origen_id","trabajador_id","empresa_id") REFERENCES "planilla"."asistentes_de_jornada"("id","jornada_id","trabajador_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "novedades_asistente_idx" ON "planilla"."novedades" USING btree ("asistente_id") WHERE "planilla"."novedades"."asistente_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_de_cuadrilla_validas" CHECK (("planilla"."novedades"."origen" = 'cuadrilla') = ("planilla"."novedades"."asistente_id" is not null) and ("planilla"."novedades"."origen" <> 'cuadrilla' or "planilla"."novedades"."clase" in ('dias', 'unidades')));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_origen_valido" CHECK ("planilla"."novedades"."origen" in ('manual', 'cultivos', 'ganaderia', 'descuentos', 'cuadrilla'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."asistentes_de_jornada" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."asistentes_de_jornada" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."asistentes_de_jornada" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."cuadrillas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."cuadrillas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."cuadrillas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."jornadas_de_cuadrilla" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."jornadas_de_cuadrilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."jornadas_de_cuadrilla" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));