CREATE TABLE "contabilidad"."lineas_de_partida" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"partida_id" uuid NOT NULL,
	"numero" smallint NOT NULL,
	"cuenta_id" uuid NOT NULL,
	"debe" numeric(14, 2) DEFAULT '0' NOT NULL,
	"haber" numeric(14, 2) DEFAULT '0' NOT NULL,
	"descripcion" text,
	"tercero_id" uuid,
	"cuenta_bancaria_id" uuid,
	"activo_id" uuid,
	"documento_id" uuid,
	"localidad_id" uuid,
	"departamento_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_partida_numero_unico" UNIQUE("partida_id","numero"),
	CONSTRAINT "lineas_de_partida_montos_validos" CHECK ("contabilidad"."lineas_de_partida"."debe" >= 0 and "contabilidad"."lineas_de_partida"."haber" >= 0),
	CONSTRAINT "lineas_de_partida_debe_o_haber" CHECK (("contabilidad"."lineas_de_partida"."debe" = 0) <> ("contabilidad"."lineas_de_partida"."haber" = 0)),
	CONSTRAINT "lineas_de_partida_descripcion_larga" CHECK ("contabilidad"."lineas_de_partida"."descripcion" is null or char_length(btrim("contabilidad"."lineas_de_partida"."descripcion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contabilidad"."partidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer,
	"anio_de_numero" integer,
	"tipo" text NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"fecha" date NOT NULL,
	"fecha_del_hecho" date,
	"ejercicio" smallint NOT NULL,
	"mes" smallint NOT NULL,
	"glosa" text NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"es_conciliatoria" boolean DEFAULT false NOT NULL,
	"hecho_evento_id" uuid,
	"origen_modulo" text,
	"origen_documento_id" uuid,
	"reversa_de_id" uuid,
	"respaldo_archivo_id" uuid,
	"referencia_de_respaldo" text,
	"enviada_por" uuid,
	"aprobada_por" uuid,
	"aprobada_en" timestamp with time zone,
	"anulada_en" timestamp with time zone,
	"anulada_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "partidas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "partidas_tipo_valido" CHECK ("contabilidad"."partidas"."tipo" in ('diario', 'ajuste', 'reclasificacion', 'apertura', 'cierre', 'correccion', 'automatica')),
	CONSTRAINT "partidas_estado_valido" CHECK ("contabilidad"."partidas"."estado" in ('borrador', 'por_aprobar', 'contabilizada', 'anulada')),
	CONSTRAINT "partidas_numero_segun_estado" CHECK (("contabilidad"."partidas"."numero" is null) = ("contabilidad"."partidas"."estado" in ('borrador', 'por_aprobar'))),
	CONSTRAINT "partidas_anio_con_numero" CHECK (("contabilidad"."partidas"."numero" is null) = ("contabilidad"."partidas"."anio_de_numero" is null)),
	CONSTRAINT "partidas_ejercicio_de_la_fecha" CHECK ("contabilidad"."partidas"."ejercicio" = extract(year from "contabilidad"."partidas"."fecha")),
	CONSTRAINT "partidas_mes_de_la_fecha" CHECK ("contabilidad"."partidas"."mes" = extract(month from "contabilidad"."partidas"."fecha") or ("contabilidad"."partidas"."mes" = 13 and extract(month from "contabilidad"."partidas"."fecha") = 12 and extract(day from "contabilidad"."partidas"."fecha") = 31)),
	CONSTRAINT "partidas_fecha_del_hecho" CHECK ("contabilidad"."partidas"."fecha_del_hecho" is null or "contabilidad"."partidas"."fecha" >= "contabilidad"."partidas"."fecha_del_hecho" or "contabilidad"."partidas"."tipo" = 'apertura'),
	CONSTRAINT "partidas_glosa_larga" CHECK (char_length(btrim("contabilidad"."partidas"."glosa")) between 1 and 500),
	CONSTRAINT "partidas_total_no_negativo" CHECK ("contabilidad"."partidas"."total" >= 0),
	CONSTRAINT "partidas_automatica_con_hecho" CHECK (("contabilidad"."partidas"."tipo" = 'automatica') = ("contabilidad"."partidas"."hecho_evento_id" is not null)),
	CONSTRAINT "partidas_origen_completo" CHECK (("contabilidad"."partidas"."origen_modulo" is null) = ("contabilidad"."partidas"."origen_documento_id" is null)),
	CONSTRAINT "partidas_referencia_larga" CHECK ("contabilidad"."partidas"."referencia_de_respaldo" is null or char_length(btrim("contabilidad"."partidas"."referencia_de_respaldo")) between 1 and 150),
	CONSTRAINT "partidas_anulacion_completa" CHECK (("contabilidad"."partidas"."estado" = 'anulada') = ("contabilidad"."partidas"."anulada_en" is not null and "contabilidad"."partidas"."anulada_por" is not null and "contabilidad"."partidas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "partidas_motivo_de_anulacion_largo" CHECK ("contabilidad"."partidas"."motivo_de_anulacion" is null or char_length(btrim("contabilidad"."partidas"."motivo_de_anulacion")) between 1 and 500),
	CONSTRAINT "partidas_aprobacion_completa" CHECK (("contabilidad"."partidas"."aprobada_por" is null) = ("contabilidad"."partidas"."aprobada_en" is null))
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contabilidad"."periodos" (
	"empresa_id" uuid NOT NULL,
	"ejercicio" smallint NOT NULL,
	"mes" smallint NOT NULL,
	"desde" date NOT NULL,
	"hasta" date NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"cerrado_en" timestamp with time zone,
	"cerrado_por" uuid,
	"revision" jsonb,
	"motivo_de_cierre" text,
	"veces_reabierto" smallint DEFAULT 0 NOT NULL,
	"definitivo_por" text,
	"impresion_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "periodos_pkey" PRIMARY KEY("empresa_id","ejercicio","mes"),
	CONSTRAINT "periodos_mes_valido" CHECK ("contabilidad"."periodos"."mes" between 1 and 13),
	CONSTRAINT "periodos_ejercicio_del_mes" CHECK (extract(year from "contabilidad"."periodos"."desde") = "contabilidad"."periodos"."ejercicio"),
	CONSTRAINT "periodos_rango_valido" CHECK ("contabilidad"."periodos"."desde" <= "contabilidad"."periodos"."hasta"),
	CONSTRAINT "periodos_el_13_es_un_dia" CHECK ("contabilidad"."periodos"."mes" <> 13 or ("contabilidad"."periodos"."desde" = "contabilidad"."periodos"."hasta" and extract(month from "contabilidad"."periodos"."desde") = 12 and extract(day from "contabilidad"."periodos"."desde") = 31)),
	CONSTRAINT "periodos_estado_valido" CHECK ("contabilidad"."periodos"."estado" in ('abierto', 'cerrado', 'definitivo')),
	CONSTRAINT "periodos_cierre_con_fecha" CHECK (("contabilidad"."periodos"."estado" <> 'abierto') = ("contabilidad"."periodos"."cerrado_en" is not null)),
	CONSTRAINT "periodos_motivo_de_cierre_largo" CHECK ("contabilidad"."periodos"."motivo_de_cierre" is null or char_length(btrim("contabilidad"."periodos"."motivo_de_cierre")) between 1 and 500),
	CONSTRAINT "periodos_definitivo_por_valido" CHECK ("contabilidad"."periodos"."definitivo_por" is null or "contabilidad"."periodos"."definitivo_por" in ('impresion', 'cierre_de_ejercicio')),
	CONSTRAINT "periodos_definitivo_con_motivo" CHECK (("contabilidad"."periodos"."estado" = 'definitivo') = ("contabilidad"."periodos"."definitivo_por" is not null)),
	CONSTRAINT "periodos_impresion_si_definitivo_por_impresion" CHECK ("contabilidad"."periodos"."definitivo_por" is distinct from 'impresion' or "contabilidad"."periodos"."impresion_id" is not null),
	CONSTRAINT "periodos_impresion_solo_si_definitivo" CHECK ("contabilidad"."periodos"."impresion_id" is null or "contabilidad"."periodos"."estado" = 'definitivo')
);
--> statement-breakpoint
ALTER TABLE "contabilidad"."periodos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_tercero_id_terceros_id_fk" FOREIGN KEY ("tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_partida_fk" FOREIGN KEY ("partida_id","empresa_id") REFERENCES "contabilidad"."partidas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_cuenta_fk" FOREIGN KEY ("cuenta_id","empresa_id") REFERENCES "contabilidad"."cuentas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."lineas_de_partida" ADD CONSTRAINT "lineas_de_partida_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_periodo_fk" FOREIGN KEY ("empresa_id","ejercicio","mes") REFERENCES "contabilidad"."periodos"("empresa_id","ejercicio","mes") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_reversa_de_fk" FOREIGN KEY ("reversa_de_id","empresa_id") REFERENCES "contabilidad"."partidas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD CONSTRAINT "partidas_respaldo_fk" FOREIGN KEY ("respaldo_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contabilidad"."periodos" ADD CONSTRAINT "periodos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_partida_mayor_idx" ON "contabilidad"."lineas_de_partida" USING btree ("cuenta_id","partida_id");--> statement-breakpoint
CREATE INDEX "lineas_de_partida_tercero_idx" ON "contabilidad"."lineas_de_partida" USING btree ("empresa_id","tercero_id") WHERE "contabilidad"."lineas_de_partida"."tercero_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_partida_localidad_idx" ON "contabilidad"."lineas_de_partida" USING btree ("empresa_id","localidad_id") WHERE "contabilidad"."lineas_de_partida"."localidad_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_partida_departamento_idx" ON "contabilidad"."lineas_de_partida" USING btree ("empresa_id","departamento_id") WHERE "contabilidad"."lineas_de_partida"."departamento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "partidas_numero_unico" ON "contabilidad"."partidas" USING btree ("empresa_id","anio_de_numero","numero") WHERE "contabilidad"."partidas"."numero" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "partidas_una_reversa_vigente" ON "contabilidad"."partidas" USING btree ("reversa_de_id") WHERE "contabilidad"."partidas"."reversa_de_id" is not null and "contabilidad"."partidas"."estado" <> 'anulada';--> statement-breakpoint
CREATE UNIQUE INDEX "partidas_respaldo_unico" ON "contabilidad"."partidas" USING btree ("respaldo_archivo_id") WHERE "contabilidad"."partidas"."respaldo_archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "partidas_diario_idx" ON "contabilidad"."partidas" USING btree ("empresa_id","fecha","numero");--> statement-breakpoint
CREATE INDEX "partidas_pendientes_idx" ON "contabilidad"."partidas" USING btree ("empresa_id","estado") WHERE "contabilidad"."partidas"."estado" in ('borrador', 'por_aprobar');--> statement-breakpoint
CREATE INDEX "partidas_origen_idx" ON "contabilidad"."partidas" USING btree ("empresa_id","origen_modulo","origen_documento_id") WHERE "contabilidad"."partidas"."origen_documento_id" is not null;--> statement-breakpoint
CREATE INDEX "partidas_hecho_idx" ON "contabilidad"."partidas" USING btree ("hecho_evento_id");--> statement-breakpoint
CREATE INDEX "partidas_reversa_de_idx" ON "contabilidad"."partidas" USING btree ("reversa_de_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."lineas_de_partida" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."partidas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "contabilidad"."periodos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);