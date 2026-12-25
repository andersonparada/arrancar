CREATE TABLE "cuentas_por_cobrar"."ajustes_de_conteo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"conteo_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"destino_del_faltante" text,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_de_conteo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ajustes_de_conteo_tipo_valido" CHECK ("cuentas_por_cobrar"."ajustes_de_conteo"."tipo" in ('faltante', 'sobrante', 'saldo_inicial', 'dinero_del_dueno')),
	CONSTRAINT "ajustes_de_conteo_monto_positivo" CHECK ("cuentas_por_cobrar"."ajustes_de_conteo"."monto" > 0),
	CONSTRAINT "ajustes_de_conteo_destino_del_faltante" CHECK (("cuentas_por_cobrar"."ajustes_de_conteo"."tipo" = 'faltante') = ("cuentas_por_cobrar"."ajustes_de_conteo"."destino_del_faltante" is not null)
      and ("cuentas_por_cobrar"."ajustes_de_conteo"."destino_del_faltante" is null or "cuentas_por_cobrar"."ajustes_de_conteo"."destino_del_faltante" in ('perdida'))),
	CONSTRAINT "ajustes_de_conteo_estado_valido" CHECK ("cuentas_por_cobrar"."ajustes_de_conteo"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "ajustes_de_conteo_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."ajustes_de_conteo"."estado" = 'anulado') = ("cuentas_por_cobrar"."ajustes_de_conteo"."fecha_de_anulacion" is not null)
      and ("cuentas_por_cobrar"."ajustes_de_conteo"."fecha_de_anulacion" is null or "cuentas_por_cobrar"."ajustes_de_conteo"."fecha_de_anulacion" >= "cuentas_por_cobrar"."ajustes_de_conteo"."fecha")),
	CONSTRAINT "ajustes_de_conteo_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."ajustes_de_conteo"."motivo")) between 1 and 300),
	CONSTRAINT "ajustes_de_conteo_anulacion_completa" CHECK (("cuentas_por_cobrar"."ajustes_de_conteo"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."ajustes_de_conteo"."anulado_en", "cuentas_por_cobrar"."ajustes_de_conteo"."anulado_por", "cuentas_por_cobrar"."ajustes_de_conteo"."motivo_de_anulacion") = 3)),
	CONSTRAINT "ajustes_de_conteo_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."ajustes_de_conteo"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."ajustes_de_conteo"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_conteo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."conteos_de_valores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"contado_en" timestamp with time zone NOT NULL,
	"efectivo_contado" numeric(14, 2) NOT NULL,
	"efectivo_esperado" numeric(14, 2) NOT NULL,
	"diferencia_de_efectivo" numeric(14, 2) NOT NULL,
	"contado_por" text,
	"clave_de_idempotencia" uuid,
	"hash_del_contenido" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conteos_de_valores_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conteos_de_valores_contado_no_negativo" CHECK ("cuentas_por_cobrar"."conteos_de_valores"."efectivo_contado" >= 0),
	CONSTRAINT "conteos_de_valores_diferencia_cuadra" CHECK ("cuentas_por_cobrar"."conteos_de_valores"."diferencia_de_efectivo" = "cuentas_por_cobrar"."conteos_de_valores"."efectivo_contado" - "cuentas_por_cobrar"."conteos_de_valores"."efectivo_esperado"),
	CONSTRAINT "conteos_de_valores_idempotencia_completa" CHECK (("cuentas_por_cobrar"."conteos_de_valores"."clave_de_idempotencia" is null) = ("cuentas_por_cobrar"."conteos_de_valores"."hash_del_contenido" is null)),
	CONSTRAINT "conteos_de_valores_contado_por_largo" CHECK ("cuentas_por_cobrar"."conteos_de_valores"."contado_por" is null or char_length(btrim("cuentas_por_cobrar"."conteos_de_valores"."contado_por")) between 1 and 150)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."conteos_de_valores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."salidas_de_valores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"destino" text NOT NULL,
	"efectivo" numeric(14, 2) NOT NULL,
	"banco" text,
	"cuenta" text,
	"boleta" text,
	"cuenta_normalizada" text GENERATED ALWAYS AS (upper(regexp_replace(cuenta, '[^A-Za-z0-9]', '', 'g'))) STORED,
	"boleta_normalizada" text GENERATED ALWAYS AS (upper(regexp_replace(boleta, '[^A-Za-z0-9]', '', 'g'))) STORED,
	"concepto_id" uuid,
	"tipo_de_comprobante" text,
	"numero_de_comprobante" text,
	"pago_de_planilla_id" uuid,
	"anticipo_de_planilla_id" uuid,
	"entregado_a" text NOT NULL,
	"motivo" text,
	"clave_de_idempotencia" uuid,
	"hash_del_contenido" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "salidas_de_valores_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "salidas_de_valores_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "salidas_de_valores_destino_valido" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."destino" in ('banco', 'gasto', 'dueno', 'planilla', 'otro')),
	CONSTRAINT "salidas_de_valores_banco_completo" CHECK (num_nonnulls("cuentas_por_cobrar"."salidas_de_valores"."banco", "cuentas_por_cobrar"."salidas_de_valores"."cuenta", "cuentas_por_cobrar"."salidas_de_valores"."boleta") = case when "cuentas_por_cobrar"."salidas_de_valores"."destino" = 'banco' then 3 else 0 end),
	CONSTRAINT "salidas_de_valores_boleta_con_letras_o_numeros" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."destino" <> 'banco' or ("cuentas_por_cobrar"."salidas_de_valores"."cuenta_normalizada" <> '' and "cuentas_por_cobrar"."salidas_de_valores"."boleta_normalizada" <> '')),
	CONSTRAINT "salidas_de_valores_planilla_con_un_pago" CHECK (num_nonnulls("cuentas_por_cobrar"."salidas_de_valores"."pago_de_planilla_id", "cuentas_por_cobrar"."salidas_de_valores"."anticipo_de_planilla_id") = case when "cuentas_por_cobrar"."salidas_de_valores"."destino" = 'planilla' then 1 else 0 end),
	CONSTRAINT "salidas_de_valores_motivo_obligatorio" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."destino" not in ('dueno', 'otro') or "cuentas_por_cobrar"."salidas_de_valores"."motivo" is not null),
	CONSTRAINT "salidas_de_valores_gasto_con_concepto" CHECK (num_nonnulls("cuentas_por_cobrar"."salidas_de_valores"."concepto_id", "cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante") = case when "cuentas_por_cobrar"."salidas_de_valores"."destino" = 'gasto' then 2 else 0 end),
	CONSTRAINT "salidas_de_valores_comprobante_valido" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante" is null or "cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante" in ('recibo', 'otro', 'ninguno')),
	CONSTRAINT "salidas_de_valores_numero_o_motivo" CHECK (("cuentas_por_cobrar"."salidas_de_valores"."numero_de_comprobante" is null or "cuentas_por_cobrar"."salidas_de_valores"."destino" = 'gasto')
      and ("cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante" is null or "cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante" = 'ninguno' or "cuentas_por_cobrar"."salidas_de_valores"."numero_de_comprobante" is not null)
      and ("cuentas_por_cobrar"."salidas_de_valores"."tipo_de_comprobante" is distinct from 'ninguno' or "cuentas_por_cobrar"."salidas_de_valores"."motivo" is not null)),
	CONSTRAINT "salidas_de_valores_efectivo_positivo" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."efectivo" > 0),
	CONSTRAINT "salidas_de_valores_idempotencia_completa" CHECK (("cuentas_por_cobrar"."salidas_de_valores"."clave_de_idempotencia" is null) = ("cuentas_por_cobrar"."salidas_de_valores"."hash_del_contenido" is null)),
	CONSTRAINT "salidas_de_valores_estado_valido" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "salidas_de_valores_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."salidas_de_valores"."estado" = 'anulado') = ("cuentas_por_cobrar"."salidas_de_valores"."fecha_de_anulacion" is not null)
      and ("cuentas_por_cobrar"."salidas_de_valores"."fecha_de_anulacion" is null or "cuentas_por_cobrar"."salidas_de_valores"."fecha_de_anulacion" >= "cuentas_por_cobrar"."salidas_de_valores"."fecha")),
	CONSTRAINT "salidas_de_valores_entregado_a_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."entregado_a")) between 1 and 150),
	CONSTRAINT "salidas_de_valores_motivo_largo" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."motivo" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."motivo")) between 1 and 300),
	CONSTRAINT "salidas_de_valores_banco_largo" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."banco" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."banco")) between 1 and 60),
	CONSTRAINT "salidas_de_valores_cuenta_larga" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."cuenta" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."cuenta")) between 1 and 40),
	CONSTRAINT "salidas_de_valores_boleta_larga" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."boleta" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."boleta")) between 1 and 60),
	CONSTRAINT "salidas_de_valores_numero_de_comprobante_largo" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."numero_de_comprobante" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."numero_de_comprobante")) between 1 and 60),
	CONSTRAINT "salidas_de_valores_anulacion_completa" CHECK (("cuentas_por_cobrar"."salidas_de_valores"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."salidas_de_valores"."anulado_en", "cuentas_por_cobrar"."salidas_de_valores"."anulado_por", "cuentas_por_cobrar"."salidas_de_valores"."motivo_de_anulacion") = 3)),
	CONSTRAINT "salidas_de_valores_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."salidas_de_valores"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_conteo" ADD CONSTRAINT "ajustes_de_conteo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_conteo" ADD CONSTRAINT "ajustes_de_conteo_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id") REFERENCES "cuentas_por_cobrar"."conteos_de_valores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."conteos_de_valores" ADD CONSTRAINT "conteos_de_valores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "cuentas_por_cobrar"."conceptos_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_pago_de_planilla_fk" FOREIGN KEY ("pago_de_planilla_id","empresa_id") REFERENCES "planilla"."pagos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_anticipo_de_planilla_fk" FOREIGN KEY ("anticipo_de_planilla_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ajustes_de_conteo_uno_por_tipo" ON "cuentas_por_cobrar"."ajustes_de_conteo" USING btree ("conteo_id","tipo") WHERE "cuentas_por_cobrar"."ajustes_de_conteo"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "ajustes_de_conteo_saldo_inicial_unico" ON "cuentas_por_cobrar"."ajustes_de_conteo" USING btree ("empresa_id") WHERE "cuentas_por_cobrar"."ajustes_de_conteo"."tipo" = 'saldo_inicial' and "cuentas_por_cobrar"."ajustes_de_conteo"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "ajustes_de_conteo_conteo_idx" ON "cuentas_por_cobrar"."ajustes_de_conteo" USING btree ("conteo_id");--> statement-breakpoint
CREATE INDEX "ajustes_de_conteo_fecha_idx" ON "cuentas_por_cobrar"."ajustes_de_conteo" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "conteos_de_valores_contado_en_idx" ON "cuentas_por_cobrar"."conteos_de_valores" USING btree ("empresa_id","contado_en" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "conteos_de_valores_idempotencia_unica" ON "cuentas_por_cobrar"."conteos_de_valores" USING btree ("empresa_id","clave_de_idempotencia") WHERE "cuentas_por_cobrar"."conteos_de_valores"."clave_de_idempotencia" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "salidas_de_valores_boleta_unica" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("empresa_id","cuenta_normalizada","boleta_normalizada") WHERE "cuentas_por_cobrar"."salidas_de_valores"."destino" = 'banco' and "cuentas_por_cobrar"."salidas_de_valores"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "salidas_de_valores_idempotencia_unica" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("empresa_id","clave_de_idempotencia") WHERE "cuentas_por_cobrar"."salidas_de_valores"."clave_de_idempotencia" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "salidas_de_valores_pago_de_planilla_unico" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("pago_de_planilla_id") WHERE "cuentas_por_cobrar"."salidas_de_valores"."pago_de_planilla_id" is not null and "cuentas_por_cobrar"."salidas_de_valores"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "salidas_de_valores_anticipo_de_planilla_unico" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("anticipo_de_planilla_id") WHERE "cuentas_por_cobrar"."salidas_de_valores"."anticipo_de_planilla_id" is not null and "cuentas_por_cobrar"."salidas_de_valores"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "salidas_de_valores_fecha_idx" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "salidas_de_valores_concepto_idx" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("concepto_id") WHERE "cuentas_por_cobrar"."salidas_de_valores"."concepto_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."ajustes_de_conteo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."conteos_de_valores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."salidas_de_valores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);