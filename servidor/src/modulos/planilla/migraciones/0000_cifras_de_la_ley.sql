CREATE SCHEMA "planilla";
--> statement-breakpoint
CREATE TABLE "planilla"."asuetos_laborales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fecha" date NOT NULL,
	"efecto" text NOT NULL,
	"nombre" text NOT NULL,
	"medio_dia" boolean DEFAULT false NOT NULL,
	"version" smallint NOT NULL,
	"fuente" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "asuetos_laborales_version_unica" UNIQUE("fecha","version"),
	CONSTRAINT "asuetos_laborales_efecto_valido" CHECK ("planilla"."asuetos_laborales"."efecto" in ('agrega', 'quita')),
	CONSTRAINT "asuetos_laborales_nombre_valido" CHECK (char_length("planilla"."asuetos_laborales"."nombre") between 1 and 80),
	CONSTRAINT "asuetos_laborales_version_valida" CHECK ("planilla"."asuetos_laborales"."version" >= 1),
	CONSTRAINT "asuetos_laborales_fuente_valida" CHECK (char_length("planilla"."asuetos_laborales"."fuente") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_laborales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."circunscripciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"departamento_codigo" char(2) NOT NULL,
	"circunscripcion" smallint NOT NULL,
	"vigente_desde" date NOT NULL,
	"version" smallint NOT NULL,
	"fuente" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "circunscripciones_vigencia_unica" UNIQUE("departamento_codigo","vigente_desde","version"),
	CONSTRAINT "circunscripciones_circunscripcion_valida" CHECK ("planilla"."circunscripciones"."circunscripcion" in (1, 2)),
	CONSTRAINT "circunscripciones_version_valida" CHECK ("planilla"."circunscripciones"."version" >= 1),
	CONSTRAINT "circunscripciones_fuente_valida" CHECK (char_length("planilla"."circunscripciones"."fuente") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."circunscripciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."escala_de_suspension_sin_igss" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"antiguedad_minima_meses" smallint NOT NULL,
	"meses_cubiertos" smallint NOT NULL,
	"porcentaje" numeric(7, 4) NOT NULL,
	"vigente_desde" date NOT NULL,
	"version" smallint NOT NULL,
	"fuente" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "escala_de_suspension_vigencia_unica" UNIQUE("antiguedad_minima_meses","vigente_desde","version"),
	CONSTRAINT "escala_de_suspension_antiguedad_valida" CHECK ("planilla"."escala_de_suspension_sin_igss"."antiguedad_minima_meses" >= 0),
	CONSTRAINT "escala_de_suspension_meses_validos" CHECK ("planilla"."escala_de_suspension_sin_igss"."meses_cubiertos" > 0),
	CONSTRAINT "escala_de_suspension_porcentaje_valido" CHECK ("planilla"."escala_de_suspension_sin_igss"."porcentaje" > 0 and "planilla"."escala_de_suspension_sin_igss"."porcentaje" <= 100),
	CONSTRAINT "escala_de_suspension_version_valida" CHECK ("planilla"."escala_de_suspension_sin_igss"."version" >= 1),
	CONSTRAINT "escala_de_suspension_fuente_valida" CHECK (char_length("planilla"."escala_de_suspension_sin_igss"."fuente") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."escala_de_suspension_sin_igss" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."parametros_legales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clave" text NOT NULL,
	"vigente_desde" date NOT NULL,
	"valor" numeric(14, 4) NOT NULL,
	"version" smallint NOT NULL,
	"fuente" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "parametros_legales_vigencia_unica" UNIQUE("clave","vigente_desde","version"),
	CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_excedente_max_pct', 'embargo_adicional_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas')),
	CONSTRAINT "parametros_legales_version_valida" CHECK ("planilla"."parametros_legales"."version" >= 1),
	CONSTRAINT "parametros_legales_valor_valido" CHECK ("planilla"."parametros_legales"."valor" >= 0),
	CONSTRAINT "parametros_legales_fuente_valida" CHECK (char_length("planilla"."parametros_legales"."fuente") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."salarios_minimos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actividad" text NOT NULL,
	"circunscripcion" smallint NOT NULL,
	"vigente_desde" date NOT NULL,
	"diario" numeric(14, 2) NOT NULL,
	"mensual" numeric(14, 2) NOT NULL,
	"version" smallint NOT NULL,
	"fuente" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "salarios_minimos_vigencia_unica" UNIQUE("actividad","circunscripcion","vigente_desde","version"),
	CONSTRAINT "salarios_minimos_actividad_valida" CHECK ("planilla"."salarios_minimos"."actividad" in ('agricola', 'no_agricola', 'exportadora_maquila')),
	CONSTRAINT "salarios_minimos_circunscripcion_valida" CHECK ("planilla"."salarios_minimos"."circunscripcion" in (1, 2)),
	CONSTRAINT "salarios_minimos_version_valida" CHECK ("planilla"."salarios_minimos"."version" >= 1),
	CONSTRAINT "salarios_minimos_montos_validos" CHECK ("planilla"."salarios_minimos"."diario" > 0 and "planilla"."salarios_minimos"."mensual" > 0),
	CONSTRAINT "salarios_minimos_fuente_valida" CHECK (char_length("planilla"."salarios_minimos"."fuente") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."salarios_minimos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."circunscripciones" ADD CONSTRAINT "circunscripciones_departamento_codigo_departamentos_codigo_fk" FOREIGN KEY ("departamento_codigo") REFERENCES "core"."departamentos"("codigo") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "agregar_solo_soporte" ON "planilla"."asuetos_laborales" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.es_superacceso_de_la_transaccion());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "planilla"."asuetos_laborales" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_solo_soporte" ON "planilla"."circunscripciones" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.es_superacceso_de_la_transaccion());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "planilla"."circunscripciones" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_solo_soporte" ON "planilla"."escala_de_suspension_sin_igss" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.es_superacceso_de_la_transaccion());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "planilla"."escala_de_suspension_sin_igss" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_solo_soporte" ON "planilla"."parametros_legales" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.es_superacceso_de_la_transaccion());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "planilla"."parametros_legales" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_solo_soporte" ON "planilla"."salarios_minimos" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.es_superacceso_de_la_transaccion());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "planilla"."salarios_minimos" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);