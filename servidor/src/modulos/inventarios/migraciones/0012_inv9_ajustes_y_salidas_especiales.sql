CREATE TABLE "inventarios"."ajustes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"bodega_id" uuid NOT NULL,
	"estado" text DEFAULT 'por_aprobar' NOT NULL,
	"aprobado_en" timestamp with time zone,
	"aprobado_por" uuid,
	"rechazado_en" timestamp with time zone,
	"rechazado_por" uuid,
	"motivo_de_rechazo" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_numero_unico" UNIQUE("empresa_id","numero"),
	CONSTRAINT "ajustes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ajustes_numero_positivo" CHECK ("inventarios"."ajustes"."numero" > 0),
	CONSTRAINT "ajustes_estado" CHECK ("inventarios"."ajustes"."estado" in ('por_aprobar', 'aprobado', 'rechazado', 'anulado')),
	CONSTRAINT "ajustes_aprobacion_completa" CHECK (("inventarios"."ajustes"."estado" in ('aprobado', 'anulado')) = ("inventarios"."ajustes"."aprobado_en" is not null and "inventarios"."ajustes"."aprobado_por" is not null)),
	CONSTRAINT "ajustes_rechazo_completo" CHECK (("inventarios"."ajustes"."estado" = 'rechazado') = ("inventarios"."ajustes"."rechazado_en" is not null and "inventarios"."ajustes"."rechazado_por" is not null and "inventarios"."ajustes"."motivo_de_rechazo" is not null)),
	CONSTRAINT "ajustes_anulacion_completa" CHECK (("inventarios"."ajustes"."estado" = 'anulado') = ("inventarios"."ajustes"."anulado_en" is not null and "inventarios"."ajustes"."anulado_por" is not null and "inventarios"."ajustes"."motivo_de_anulacion" is not null)),
	CONSTRAINT "ajustes_motivo_de_rechazo_largo" CHECK ("inventarios"."ajustes"."motivo_de_rechazo" is null or char_length(btrim("inventarios"."ajustes"."motivo_de_rechazo")) between 1 and 300),
	CONSTRAINT "ajustes_motivo_de_anulacion_largo" CHECK ("inventarios"."ajustes"."motivo_de_anulacion" is null or char_length(btrim("inventarios"."ajustes"."motivo_de_anulacion")) between 1 and 300),
	CONSTRAINT "ajustes_observaciones_largo" CHECK ("inventarios"."ajustes"."observaciones" is null or char_length(btrim("inventarios"."ajustes"."observaciones")) between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."lineas_de_ajuste" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ajuste_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"articulo_id" uuid NOT NULL,
	"lote_id" uuid,
	"cantidad" numeric(14, 4) NOT NULL,
	"causa" text NOT NULL,
	"movimiento_de_origen_id" uuid,
	"soporte_numero" text,
	"soporte_archivo_id" uuid,
	"costo_total" numeric(14, 2),
	"requiere_factura" boolean DEFAULT false NOT NULL,
	"observacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_ajuste_orden_unico" UNIQUE("ajuste_id","orden"),
	CONSTRAINT "lineas_de_ajuste_orden" CHECK ("inventarios"."lineas_de_ajuste"."orden" > 0),
	CONSTRAINT "lineas_de_ajuste_cantidad" CHECK ("inventarios"."lineas_de_ajuste"."cantidad" <> 0),
	CONSTRAINT "lineas_de_ajuste_causa" CHECK ("inventarios"."lineas_de_ajuste"."causa" in ('perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto', 'sin_causa_exceptuada', 'sobrante', 'error_de_registro')),
	CONSTRAINT "lineas_de_ajuste_signo_segun_causa" CHECK (("inventarios"."lineas_de_ajuste"."cantidad" > 0) = ("inventarios"."lineas_de_ajuste"."causa" in ('sobrante', 'error_de_registro'))),
	CONSTRAINT "lineas_de_ajuste_origen_segun_causa" CHECK (("inventarios"."lineas_de_ajuste"."causa" = 'error_de_registro') = ("inventarios"."lineas_de_ajuste"."movimiento_de_origen_id" is not null)),
	CONSTRAINT "lineas_de_ajuste_costo" CHECK ("inventarios"."lineas_de_ajuste"."costo_total" is null or "inventarios"."lineas_de_ajuste"."costo_total" >= 0),
	CONSTRAINT "lineas_de_ajuste_soporte_largo" CHECK ("inventarios"."lineas_de_ajuste"."soporte_numero" is null or char_length(btrim("inventarios"."lineas_de_ajuste"."soporte_numero")) between 1 and 60),
	CONSTRAINT "lineas_de_ajuste_observacion_largo" CHECK ("inventarios"."lineas_de_ajuste"."observacion" is null or char_length(btrim("inventarios"."lineas_de_ajuste"."observacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" DROP CONSTRAINT "documentos_soporte_de_entrada";--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" DROP CONSTRAINT "documentos_clase_valida";--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" DROP CONSTRAINT "documentos_causa_segun_clase";--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" DROP CONSTRAINT "documentos_causa_valida";--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "serie_fel" text;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "numero_fel" text;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "autorizacion_fel" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "ajuste_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_ajuste_fk" FOREIGN KEY ("ajuste_id","empresa_id") REFERENCES "inventarios"."ajustes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_origen_fk" FOREIGN KEY ("movimiento_de_origen_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_soporte_fk" FOREIGN KEY ("soporte_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_bodega_fecha_idx" ON "inventarios"."ajustes" USING btree ("bodega_id","fecha");--> statement-breakpoint
CREATE INDEX "ajustes_estado_idx" ON "inventarios"."ajustes" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "lineas_de_ajuste_articulo_idx" ON "inventarios"."lineas_de_ajuste" USING btree ("articulo_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ajuste_lote_idx" ON "inventarios"."lineas_de_ajuste" USING btree ("lote_id") WHERE "inventarios"."lineas_de_ajuste"."lote_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_ajuste_origen_idx" ON "inventarios"."lineas_de_ajuste" USING btree ("movimiento_de_origen_id") WHERE "inventarios"."lineas_de_ajuste"."movimiento_de_origen_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "lineas_de_ajuste_soporte_unico" ON "inventarios"."lineas_de_ajuste" USING btree ("soporte_archivo_id") WHERE "inventarios"."lineas_de_ajuste"."soporte_archivo_id" is not null;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_ajuste_fk" FOREIGN KEY ("ajuste_id","empresa_id") REFERENCES "inventarios"."ajustes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_ajuste_unico" ON "inventarios"."documentos" USING btree ("ajuste_id") WHERE "inventarios"."documentos"."ajuste_id" is not null;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_causa_valida_para_la_clase" CHECK ("inventarios"."documentos"."causa" is null or ("inventarios"."documentos"."clase" = 'entrada_manual' and "inventarios"."documentos"."causa" in ('produccion_propia', 'donacion_recibida', 'aporte', 'otra')) or ("inventarios"."documentos"."clase" = 'salida_especial' and "inventarios"."documentos"."causa" in ('retiro_del_dueno', 'donacion', 'muestra')));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_soporte_obligatorio" CHECK ("inventarios"."documentos"."clase" not in ('entrada_manual', 'salida_especial') or "inventarios"."documentos"."soporte" is not null);--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_ajuste_segun_clase" CHECK (("inventarios"."documentos"."clase" = 'ajuste') = ("inventarios"."documentos"."ajuste_id" is not null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_fel_de_salida_especial" CHECK ("inventarios"."documentos"."clase" = 'salida_especial' or ("inventarios"."documentos"."serie_fel" is null and "inventarios"."documentos"."numero_fel" is null and "inventarios"."documentos"."autorizacion_fel" is null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_serie_fel_largo" CHECK ("inventarios"."documentos"."serie_fel" is null or char_length(btrim("inventarios"."documentos"."serie_fel")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_numero_fel_largo" CHECK ("inventarios"."documentos"."numero_fel" is null or char_length(btrim("inventarios"."documentos"."numero_fel")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_clase_valida" CHECK ("inventarios"."documentos"."clase" in ('saldo_inicial', 'entrada_manual', 'salida_por_consumo', 'recepcion_de_compra', 'devolucion_a_proveedor', 'rebaja_de_costo', 'salida_de_traslado', 'entrada_de_traslado', 'salida_especial', 'ajuste'));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_causa_segun_clase" CHECK (("inventarios"."documentos"."clase" in ('entrada_manual', 'salida_especial')) = ("inventarios"."documentos"."causa" is not null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_causa_valida" CHECK ("inventarios"."documentos"."causa" is null or "inventarios"."documentos"."causa" in ('produccion_propia', 'donacion_recibida', 'aporte', 'otra', 'retiro_del_dueno', 'donacion', 'muestra'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."ajustes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_inventarios_bodegas" ON "inventarios"."ajustes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."lineas_de_ajuste" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);