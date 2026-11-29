CREATE TABLE "libro_de_ventas"."dte_emitidos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"autorizacion_fel" uuid NOT NULL,
	"tipo_dte" text NOT NULL,
	"serie" text NOT NULL,
	"numero" text NOT NULL,
	"fecha_emision" date NOT NULL,
	"nit_emisor" text NOT NULL,
	"codigo_de_establecimiento" integer,
	"tipo_de_identificacion" text NOT NULL,
	"nit_receptor" text NOT NULL,
	"nombre_receptor" text NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"iva" numeric(14, 2) NOT NULL,
	"otros_impuestos" numeric(14, 2) DEFAULT '0' NOT NULL,
	"otros_impuestos_detalle" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"fila_original" jsonb NOT NULL,
	"estado_sat" text NOT NULL,
	"anulado_en_la_sat_el" date,
	"lote_id" uuid NOT NULL,
	"primer_lote_id" uuid NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"documento_id" uuid,
	"motivo_de_descarte" text,
	"descartado_en" timestamp with time zone,
	"descartado_por" uuid,
	"motivo_de_bloqueo" text,
	"cliente_id" uuid,
	"concepto_de_ingreso_id" uuid,
	"tipo_de_linea" text,
	"clase_fiscal" text,
	"destino" text,
	"documento_afectado_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "dte_emitidos_autorizacion_unica" UNIQUE("empresa_id","autorizacion_fel"),
	CONSTRAINT "dte_emitidos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "dte_emitidos_tipo_dte_valido" CHECK ("libro_de_ventas"."dte_emitidos"."tipo_dte" in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FAPE', 'FCPE', 'FACA', 'FCCA', 'FAAE', 'FCAE', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'FESP', 'NCRE', 'NDEB', 'NABN', 'RECI', 'RDON')),
	CONSTRAINT "dte_emitidos_serie_valida" CHECK (char_length(btrim("libro_de_ventas"."dte_emitidos"."serie")) between 1 and 40 and btrim("libro_de_ventas"."dte_emitidos"."serie") = upper(btrim("libro_de_ventas"."dte_emitidos"."serie")) and btrim("libro_de_ventas"."dte_emitidos"."serie") !~ '\s'),
	CONSTRAINT "dte_emitidos_numero_valido" CHECK (char_length(btrim("libro_de_ventas"."dte_emitidos"."numero")) between 1 and 40 and btrim("libro_de_ventas"."dte_emitidos"."numero") = upper(btrim("libro_de_ventas"."dte_emitidos"."numero")) and btrim("libro_de_ventas"."dte_emitidos"."numero") !~ '\s'),
	CONSTRAINT "dte_emitidos_nit_emisor_valido" CHECK ("libro_de_ventas"."dte_emitidos"."nit_emisor" ~ '^[0-9]{1,12}[0-9K]$'),
	CONSTRAINT "dte_emitidos_establecimiento_positivo" CHECK ("libro_de_ventas"."dte_emitidos"."codigo_de_establecimiento" is null or "libro_de_ventas"."dte_emitidos"."codigo_de_establecimiento" > 0),
	CONSTRAINT "dte_emitidos_identificacion_valida" CHECK ("libro_de_ventas"."dte_emitidos"."tipo_de_identificacion" in ('nit', 'cui', 'extranjero', 'cf')),
	CONSTRAINT "dte_emitidos_cf_con_nit_cf" CHECK ("libro_de_ventas"."dte_emitidos"."tipo_de_identificacion" <> 'cf' or "libro_de_ventas"."dte_emitidos"."nit_receptor" = 'CF'),
	CONSTRAINT "dte_emitidos_nit_receptor_largo" CHECK (char_length(btrim("libro_de_ventas"."dte_emitidos"."nit_receptor")) between 1 and 20),
	CONSTRAINT "dte_emitidos_nombre_receptor_largo" CHECK (char_length(btrim("libro_de_ventas"."dte_emitidos"."nombre_receptor")) between 1 and 200),
	CONSTRAINT "dte_emitidos_total_positivo" CHECK ("libro_de_ventas"."dte_emitidos"."total" > 0),
	CONSTRAINT "dte_emitidos_iva_no_negativo" CHECK ("libro_de_ventas"."dte_emitidos"."iva" >= 0),
	CONSTRAINT "dte_emitidos_otros_impuestos_no_negativo" CHECK ("libro_de_ventas"."dte_emitidos"."otros_impuestos" >= 0),
	CONSTRAINT "dte_emitidos_otros_impuestos_cuadran" CHECK ("libro_de_ventas"."dte_emitidos"."iva" + "libro_de_ventas"."dte_emitidos"."otros_impuestos" <= "libro_de_ventas"."dte_emitidos"."total"),
	CONSTRAINT "dte_emitidos_moneda_en_quetzales" CHECK ("libro_de_ventas"."dte_emitidos"."moneda" = 'GTQ'),
	CONSTRAINT "dte_emitidos_fila_original_chica" CHECK (pg_column_size("libro_de_ventas"."dte_emitidos"."fila_original") <= 16384),
	CONSTRAINT "dte_emitidos_estado_sat_valido" CHECK ("libro_de_ventas"."dte_emitidos"."estado_sat" in ('vigente', 'anulado')),
	CONSTRAINT "dte_emitidos_anulado_con_fecha" CHECK (("libro_de_ventas"."dte_emitidos"."estado_sat" = 'anulado') = ("libro_de_ventas"."dte_emitidos"."anulado_en_la_sat_el" is not null)),
	CONSTRAINT "dte_emitidos_estado_valido" CHECK ("libro_de_ventas"."dte_emitidos"."estado" in ('pendiente', 'registrado', 'descartado', 'bloqueado')),
	CONSTRAINT "dte_emitidos_registrado_con_documento" CHECK (("libro_de_ventas"."dte_emitidos"."estado" = 'registrado') = ("libro_de_ventas"."dte_emitidos"."documento_id" is not null)),
	CONSTRAINT "dte_emitidos_descarte_completo" CHECK (("libro_de_ventas"."dte_emitidos"."estado" = 'descartado') = ("libro_de_ventas"."dte_emitidos"."motivo_de_descarte" is not null and "libro_de_ventas"."dte_emitidos"."descartado_en" is not null and "libro_de_ventas"."dte_emitidos"."descartado_por" is not null)),
	CONSTRAINT "dte_emitidos_motivo_de_descarte_largo" CHECK ("libro_de_ventas"."dte_emitidos"."motivo_de_descarte" is null or char_length(btrim("libro_de_ventas"."dte_emitidos"."motivo_de_descarte")) between 1 and 300),
	CONSTRAINT "dte_emitidos_bloqueo_con_motivo" CHECK (("libro_de_ventas"."dte_emitidos"."estado" = 'bloqueado') = ("libro_de_ventas"."dte_emitidos"."motivo_de_bloqueo" is not null)),
	CONSTRAINT "dte_emitidos_motivo_de_bloqueo_valido" CHECK ("libro_de_ventas"."dte_emitidos"."motivo_de_bloqueo" is null or "libro_de_ventas"."dte_emitidos"."motivo_de_bloqueo" in ('registrado_en_otra_empresa', 'anterior_a_la_fecha_de_inicio', 'factura_especial_de_compra')),
	CONSTRAINT "dte_emitidos_destino_valido" CHECK ("libro_de_ventas"."dte_emitidos"."destino" is null or "libro_de_ventas"."dte_emitidos"."destino" in ('cuentas-por-cobrar', 'ninguno')),
	CONSTRAINT "dte_emitidos_tipo_de_linea_valido" CHECK ("libro_de_ventas"."dte_emitidos"."tipo_de_linea" is null or "libro_de_ventas"."dte_emitidos"."tipo_de_linea" in ('bien', 'servicio')),
	CONSTRAINT "dte_emitidos_clase_fiscal_valida" CHECK ("libro_de_ventas"."dte_emitidos"."clase_fiscal" is null or "libro_de_ventas"."dte_emitidos"."clase_fiscal" in ('gravada', 'exenta', 'exportacion', 'no_afecta')),
	CONSTRAINT "dte_emitidos_nota_con_factura" CHECK ("libro_de_ventas"."dte_emitidos"."documento_afectado_id" is null or "libro_de_ventas"."dte_emitidos"."tipo_dte" in ('NCRE', 'NDEB', 'NABN'))
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "libro_de_ventas"."lotes_de_dte" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"formato" text NOT NULL,
	"nombre_del_archivo" text NOT NULL,
	"sha256" char(64) NOT NULL,
	"tamano_en_bytes" integer NOT NULL,
	"version_del_mapa" text NOT NULL,
	"emision_desde" date,
	"emision_hasta" date,
	"filas_leidas" integer NOT NULL,
	"filas_nuevas" integer NOT NULL,
	"filas_actualizadas" integer NOT NULL,
	"filas_sin_cambio" integer NOT NULL,
	"filas_rechazadas" integer NOT NULL,
	"anuladas_en_la_sat" integer NOT NULL,
	"rechazos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"encabezados_no_reconocidos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lotes_de_dte_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "lotes_de_dte_formato_valido" CHECK ("libro_de_ventas"."lotes_de_dte"."formato" in ('xlsx', 'xls', 'csv')),
	CONSTRAINT "lotes_de_dte_nombre_largo" CHECK (char_length(btrim("libro_de_ventas"."lotes_de_dte"."nombre_del_archivo")) between 1 and 200),
	CONSTRAINT "lotes_de_dte_sha256_valido" CHECK ("libro_de_ventas"."lotes_de_dte"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "lotes_de_dte_tamano_positivo" CHECK ("libro_de_ventas"."lotes_de_dte"."tamano_en_bytes" > 0),
	CONSTRAINT "lotes_de_dte_emision_ordenada" CHECK (("libro_de_ventas"."lotes_de_dte"."emision_desde" is null) = ("libro_de_ventas"."lotes_de_dte"."emision_hasta" is null) and ("libro_de_ventas"."lotes_de_dte"."emision_hasta" is null or "libro_de_ventas"."lotes_de_dte"."emision_hasta" >= "libro_de_ventas"."lotes_de_dte"."emision_desde")),
	CONSTRAINT "lotes_de_dte_filas_no_negativas" CHECK ("libro_de_ventas"."lotes_de_dte"."filas_leidas" >= 0 and "libro_de_ventas"."lotes_de_dte"."filas_nuevas" >= 0 and "libro_de_ventas"."lotes_de_dte"."filas_actualizadas" >= 0 and "libro_de_ventas"."lotes_de_dte"."filas_sin_cambio" >= 0 and "libro_de_ventas"."lotes_de_dte"."filas_rechazadas" >= 0 and "libro_de_ventas"."lotes_de_dte"."anuladas_en_la_sat" >= 0),
	CONSTRAINT "lotes_de_dte_filas_cuadran" CHECK ("libro_de_ventas"."lotes_de_dte"."filas_leidas" = "libro_de_ventas"."lotes_de_dte"."filas_nuevas" + "libro_de_ventas"."lotes_de_dte"."filas_actualizadas" + "libro_de_ventas"."lotes_de_dte"."filas_sin_cambio" + "libro_de_ventas"."lotes_de_dte"."filas_rechazadas"),
	CONSTRAINT "lotes_de_dte_rechazos_validos" CHECK (jsonb_typeof("libro_de_ventas"."lotes_de_dte"."rechazos") = 'array' and jsonb_array_length("libro_de_ventas"."lotes_de_dte"."rechazos") <= 1000),
	CONSTRAINT "lotes_de_dte_encabezados_validos" CHECK (jsonb_typeof("libro_de_ventas"."lotes_de_dte"."encabezados_no_reconocidos") = 'array')
);
--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."lotes_de_dte" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."documentos" ADD COLUMN "dte_emitido_id" uuid;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "libro_de_ventas"."lotes_de_dte"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_primer_lote_fk" FOREIGN KEY ("primer_lote_id","empresa_id") REFERENCES "libro_de_ventas"."lotes_de_dte"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_documento_afectado_fk" FOREIGN KEY ("documento_afectado_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_concepto_fk" FOREIGN KEY ("concepto_de_ingreso_id","empresa_id") REFERENCES "libro_de_ventas"."conceptos_de_ingreso"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."dte_emitidos" ADD CONSTRAINT "dte_emitidos_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."lotes_de_dte" ADD CONSTRAINT "lotes_de_dte_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dte_emitidos_documento_unico" ON "libro_de_ventas"."dte_emitidos" USING btree ("documento_id") WHERE "libro_de_ventas"."dte_emitidos"."documento_id" is not null;--> statement-breakpoint
CREATE INDEX "dte_emitidos_bandeja_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("empresa_id","estado","fecha_emision");--> statement-breakpoint
CREATE INDEX "dte_emitidos_receptor_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("empresa_id","nit_receptor");--> statement-breakpoint
CREATE INDEX "dte_emitidos_lote_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("lote_id");--> statement-breakpoint
CREATE INDEX "dte_emitidos_primer_lote_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("primer_lote_id");--> statement-breakpoint
CREATE INDEX "dte_emitidos_cliente_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("cliente_id") WHERE "libro_de_ventas"."dte_emitidos"."cliente_id" is not null;--> statement-breakpoint
CREATE INDEX "dte_emitidos_concepto_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("concepto_de_ingreso_id") WHERE "libro_de_ventas"."dte_emitidos"."concepto_de_ingreso_id" is not null;--> statement-breakpoint
CREATE INDEX "dte_emitidos_afectado_idx" ON "libro_de_ventas"."dte_emitidos" USING btree ("documento_afectado_id") WHERE "libro_de_ventas"."dte_emitidos"."documento_afectado_id" is not null;--> statement-breakpoint
CREATE INDEX "lotes_de_dte_empresa_idx" ON "libro_de_ventas"."lotes_de_dte" USING btree ("empresa_id","creado_en" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."documentos" ADD CONSTRAINT "documentos_dte_emitido_fk" FOREIGN KEY ("dte_emitido_id","empresa_id") REFERENCES "libro_de_ventas"."dte_emitidos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_dte_emitido_unico" ON "libro_de_ventas"."documentos" USING btree ("dte_emitido_id") WHERE "libro_de_ventas"."documentos"."dte_emitido_id" is not null and "libro_de_ventas"."documentos"."estado" = 'vigente';--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."documentos" ADD CONSTRAINT "documentos_bandeja_con_fila" CHECK (("libro_de_ventas"."documentos"."origen" = 'bandeja_sat') = ("libro_de_ventas"."documentos"."dte_emitido_id" is not null));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."dte_emitidos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_ventas"."lotes_de_dte" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
-- ¿Esta autorización FEL ya ocupa un documento de OTRA empresa de la misma cuenta (vigente o anulado en la SAT)?
-- RLS impide a la empresa activa ver los documentos de las demás; esta función, que corre con los permisos del dueño
-- de la tabla, solo responde sí o no (nunca devuelve datos del documento ni de la empresa). Lo que esté en otra cuenta
-- responde «no», para no revelar nada fuera de la cuenta.
CREATE OR REPLACE FUNCTION libro_de_ventas.autorizacion_registrada_fuera(autorizacion uuid) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, libro_de_ventas
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM libro_de_ventas.documentos d
    WHERE d.autorizacion_fel = autorizacion
      AND (d.causa_de_anulacion IS NULL OR d.causa_de_anulacion = 'fel_anulada_en_la_sat')
      AND d.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
      AND d.empresa_id <> nullif(current_setting('app.empresa_id', true), '')::uuid
  );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION libro_de_ventas.autorizacion_registrada_fuera(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION libro_de_ventas.autorizacion_registrada_fuera(uuid) TO arrancar_app;
