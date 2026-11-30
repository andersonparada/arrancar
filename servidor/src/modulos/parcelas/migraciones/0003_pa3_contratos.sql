CREATE TABLE "parcelas"."contratos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer DEFAULT 0 NOT NULL,
	"localidad_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"lado" text NOT NULL,
	"contraparte_id" uuid NOT NULL,
	"contraparte" text NOT NULL,
	"fecha_de_inicio" date NOT NULL,
	"fecha_de_fin" date,
	"prorroga_automatica" boolean DEFAULT false NOT NULL,
	"forma_de_renta" text,
	"periodicidad" text,
	"monto_por_periodo" numeric(14, 2),
	"moneda" char(3),
	"monto_incluye_iva" boolean,
	"cantidad_por_periodo" numeric(14, 3),
	"unidad_de_especie" text,
	"porcentaje_de_cosecha" numeric(5, 2),
	"producto" text,
	"dia_de_vencimiento" smallint,
	"meses_de_renta_anticipada" smallint DEFAULT 0 NOT NULL,
	"iusi_a_cargo_de" text DEFAULT 'arrendador' NOT NULL,
	"tipo_de_documento" text,
	"documento" text,
	"inscrito" boolean DEFAULT false NOT NULL,
	"fecha_de_inscripcion" date,
	"datos_de_inscripcion" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_terminacion" date,
	"motivo_de_terminacion" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "contratos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "contratos_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "contratos_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "contratos_numero_positivo" CHECK ("parcelas"."contratos"."numero" > 0),
	CONSTRAINT "contratos_clase_valida" CHECK ("parcelas"."contratos"."clase" in ('arrendamiento', 'usufructo', 'comodato', 'aparceria', 'otro')),
	CONSTRAINT "contratos_lado_valido" CHECK ("parcelas"."contratos"."lado" in ('recibido', 'otorgado')),
	CONSTRAINT "contratos_iusi_valido" CHECK ("parcelas"."contratos"."iusi_a_cargo_de" in ('arrendador', 'arrendatario')),
	CONSTRAINT "contratos_tipo_de_documento_valido" CHECK ("parcelas"."contratos"."tipo_de_documento" is null or "parcelas"."contratos"."tipo_de_documento" in ('escritura_publica', 'documento_privado', 'documento_privado_legalizado', 'verbal')),
	CONSTRAINT "contratos_estado_valido" CHECK ("parcelas"."contratos"."estado" in ('vigente', 'terminado', 'anulado')),
	CONSTRAINT "contratos_contraparte_valida" CHECK (("parcelas"."contratos"."contraparte" is null or (char_length("parcelas"."contratos"."contraparte") between 1 and 150 and "parcelas"."contratos"."contraparte" = btrim("parcelas"."contratos"."contraparte")))),
	CONSTRAINT "contratos_documento_valido" CHECK (("parcelas"."contratos"."documento" is null or (char_length("parcelas"."contratos"."documento") between 1 and 300 and "parcelas"."contratos"."documento" = btrim("parcelas"."contratos"."documento")))),
	CONSTRAINT "contratos_datos_de_inscripcion_validos" CHECK (("parcelas"."contratos"."datos_de_inscripcion" is null or (char_length("parcelas"."contratos"."datos_de_inscripcion") between 1 and 150 and "parcelas"."contratos"."datos_de_inscripcion" = btrim("parcelas"."contratos"."datos_de_inscripcion")))),
	CONSTRAINT "contratos_observaciones_validas" CHECK (("parcelas"."contratos"."observaciones" is null or (char_length("parcelas"."contratos"."observaciones") between 1 and 500 and "parcelas"."contratos"."observaciones" = btrim("parcelas"."contratos"."observaciones")))),
	CONSTRAINT "contratos_fechas_ordenadas" CHECK ("parcelas"."contratos"."fecha_de_fin" is null or "parcelas"."contratos"."fecha_de_fin" > "parcelas"."contratos"."fecha_de_inicio"),
	CONSTRAINT "contratos_inscripcion_completa" CHECK ("parcelas"."contratos"."inscrito" = ("parcelas"."contratos"."fecha_de_inscripcion" is not null)),
	CONSTRAINT "contratos_terminacion_completa" CHECK (("parcelas"."contratos"."estado" = 'terminado') = ("parcelas"."contratos"."fecha_de_terminacion" is not null) and ("parcelas"."contratos"."fecha_de_terminacion" is not null) = ("parcelas"."contratos"."motivo_de_terminacion" is not null)),
	CONSTRAINT "contratos_motivo_de_terminacion_valido" CHECK (("parcelas"."contratos"."motivo_de_terminacion" is null or (char_length("parcelas"."contratos"."motivo_de_terminacion") between 1 and 300 and "parcelas"."contratos"."motivo_de_terminacion" = btrim("parcelas"."contratos"."motivo_de_terminacion")))),
	CONSTRAINT "contratos_anulacion_completa" CHECK (("parcelas"."contratos"."estado" = 'anulado') = ("parcelas"."contratos"."anulado_en" is not null) and ("parcelas"."contratos"."anulado_en" is not null) = ("parcelas"."contratos"."anulado_por" is not null) and ("parcelas"."contratos"."anulado_por" is not null) = ("parcelas"."contratos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "contratos_motivo_de_anulacion_valido" CHECK (("parcelas"."contratos"."motivo_de_anulacion" is null or (char_length("parcelas"."contratos"."motivo_de_anulacion") between 1 and 300 and "parcelas"."contratos"."motivo_de_anulacion" = btrim("parcelas"."contratos"."motivo_de_anulacion")))),
	CONSTRAINT "contratos_forma_de_renta_valida" CHECK ("parcelas"."contratos"."forma_de_renta" is null or "parcelas"."contratos"."forma_de_renta" in ('dinero', 'especie_cantidad', 'especie_porcentaje')),
	CONSTRAINT "contratos_periodicidad_valida" CHECK ("parcelas"."contratos"."periodicidad" is null or "parcelas"."contratos"."periodicidad" in ('mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'por_cosecha', 'unica')),
	CONSTRAINT "contratos_comodato_sin_renta" CHECK ("parcelas"."contratos"."clase" <> 'comodato' or "parcelas"."contratos"."forma_de_renta" is null),
	CONSTRAINT "contratos_periodicidad_con_renta" CHECK (("parcelas"."contratos"."forma_de_renta" is null) = ("parcelas"."contratos"."periodicidad" is null)),
	CONSTRAINT "contratos_renta_en_dinero_completa" CHECK (coalesce("parcelas"."contratos"."forma_de_renta" = 'dinero', false) = ("parcelas"."contratos"."monto_por_periodo" is not null) and ("parcelas"."contratos"."monto_por_periodo" is not null) = ("parcelas"."contratos"."moneda" is not null) and ("parcelas"."contratos"."moneda" is not null) = ("parcelas"."contratos"."monto_incluye_iva" is not null) and ("parcelas"."contratos"."monto_por_periodo" is null or "parcelas"."contratos"."monto_por_periodo" > 0)),
	CONSTRAINT "contratos_renta_en_cantidad_completa" CHECK (coalesce("parcelas"."contratos"."forma_de_renta" = 'especie_cantidad', false) = ("parcelas"."contratos"."cantidad_por_periodo" is not null) and ("parcelas"."contratos"."cantidad_por_periodo" is not null) = ("parcelas"."contratos"."unidad_de_especie" is not null) and ("parcelas"."contratos"."cantidad_por_periodo" is null or "parcelas"."contratos"."cantidad_por_periodo" > 0) and ("parcelas"."contratos"."unidad_de_especie" is null or (char_length("parcelas"."contratos"."unidad_de_especie") between 1 and 30 and "parcelas"."contratos"."unidad_de_especie" = btrim("parcelas"."contratos"."unidad_de_especie")))),
	CONSTRAINT "contratos_renta_en_porcentaje_completa" CHECK (coalesce("parcelas"."contratos"."forma_de_renta" = 'especie_porcentaje', false) = ("parcelas"."contratos"."porcentaje_de_cosecha" is not null) and ("parcelas"."contratos"."porcentaje_de_cosecha" is null or ("parcelas"."contratos"."porcentaje_de_cosecha" > 0 and "parcelas"."contratos"."porcentaje_de_cosecha" <= 100))),
	CONSTRAINT "contratos_producto_de_la_especie" CHECK (coalesce("parcelas"."contratos"."forma_de_renta" in ('especie_cantidad', 'especie_porcentaje'), false) = ("parcelas"."contratos"."producto" is not null) and ("parcelas"."contratos"."producto" is null or (char_length("parcelas"."contratos"."producto") between 1 and 80 and "parcelas"."contratos"."producto" = btrim("parcelas"."contratos"."producto")))),
	CONSTRAINT "contratos_dia_de_vencimiento_valido" CHECK ("parcelas"."contratos"."dia_de_vencimiento" is null or ("parcelas"."contratos"."forma_de_renta" is not null and "parcelas"."contratos"."dia_de_vencimiento" between 1 and 31)),
	CONSTRAINT "contratos_meses_anticipados_validos" CHECK ("parcelas"."contratos"."meses_de_renta_anticipada" >= 0)
);
--> statement-breakpoint
ALTER TABLE "parcelas"."contratos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "parcelas"."parcelas_de_contratos" (
	"contrato_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"superficie_m2" numeric(14, 2),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "parcelas_de_contratos_pk" PRIMARY KEY("contrato_id","parcela_id"),
	CONSTRAINT "parcelas_de_contratos_superficie_valida" CHECK ("parcelas"."parcelas_de_contratos"."superficie_m2" is null or "parcelas"."parcelas_de_contratos"."superficie_m2" > 0)
);
--> statement-breakpoint
ALTER TABLE "parcelas"."parcelas_de_contratos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcelas"."contratos" ADD CONSTRAINT "contratos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."contratos" ADD CONSTRAINT "contratos_contraparte_id_terceros_id_fk" FOREIGN KEY ("contraparte_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."contratos" ADD CONSTRAINT "contratos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."contratos" ADD CONSTRAINT "contratos_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."parcelas_de_contratos" ADD CONSTRAINT "parcelas_de_contratos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."parcelas_de_contratos" ADD CONSTRAINT "parcelas_de_contratos_contrato_fk" FOREIGN KEY ("contrato_id","empresa_id","localidad_id") REFERENCES "parcelas"."contratos"("id","empresa_id","localidad_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."parcelas_de_contratos" ADD CONSTRAINT "parcelas_de_contratos_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contratos_estado_fin_idx" ON "parcelas"."contratos" USING btree ("empresa_id","estado","fecha_de_fin");--> statement-breakpoint
CREATE INDEX "contratos_localidad_idx" ON "parcelas"."contratos" USING btree ("localidad_id");--> statement-breakpoint
CREATE INDEX "contratos_contraparte_idx" ON "parcelas"."contratos" USING btree ("contraparte_id");--> statement-breakpoint
CREATE INDEX "parcelas_de_contratos_parcela_idx" ON "parcelas"."parcelas_de_contratos" USING btree ("parcela_id");--> statement-breakpoint
ALTER TABLE "parcelas"."usos" ADD CONSTRAINT "usos_contrato_fk" FOREIGN KEY ("contrato_id","empresa_id") REFERENCES "parcelas"."contratos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "parcelas"."contratos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "parcelas"."contratos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "parcelas"."parcelas_de_contratos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);