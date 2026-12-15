CREATE TABLE "ganaderia"."bajas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid,
	"lote_id" uuid,
	"cabezas" integer DEFAULT 1 NOT NULL,
	"categoria" text,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"venta_id" uuid,
	"causa" text,
	"detalle_de_causa" text,
	"peso_kg" numeric(7, 2),
	"retiro_forzado" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "bajas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "bajas_animal_o_lote" CHECK (num_nonnulls("ganaderia"."bajas"."animal_id", "ganaderia"."bajas"."lote_id") = 1),
	CONSTRAINT "bajas_cabezas_positivas" CHECK ("ganaderia"."bajas"."cabezas" > 0),
	CONSTRAINT "bajas_animal_una_cabeza" CHECK ("ganaderia"."bajas"."animal_id" is null or "ganaderia"."bajas"."cabezas" = 1),
	CONSTRAINT "bajas_lote_con_categoria" CHECK ("ganaderia"."bajas"."lote_id" is null or "ganaderia"."bajas"."categoria" is not null),
	CONSTRAINT "bajas_tipo_valido" CHECK ("ganaderia"."bajas"."tipo" in ('venta', 'muerte', 'robo', 'extravio', 'consumo_interno', 'donacion', 'devolucion_al_propietario')),
	CONSTRAINT "bajas_causa_valida" CHECK ("ganaderia"."bajas"."causa" is null or "ganaderia"."bajas"."causa" in ('enfermedad', 'accidente', 'parto', 'depredador', 'rayo', 'intoxicacion', 'sacrificio_sanitario', 'eutanasia', 'desconocida', 'otra')),
	CONSTRAINT "bajas_estado_valido" CHECK ("ganaderia"."bajas"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "bajas_venta_segun_tipo" CHECK (("ganaderia"."bajas"."tipo" = 'venta') = ("ganaderia"."bajas"."venta_id" is not null)),
	CONSTRAINT "bajas_causa_solo_en_muerte" CHECK (("ganaderia"."bajas"."tipo" = 'muerte') = ("ganaderia"."bajas"."causa" is not null)),
	CONSTRAINT "bajas_detalle_obligatorio" CHECK ("ganaderia"."bajas"."detalle_de_causa" is not null or ("ganaderia"."bajas"."tipo" not in ('robo', 'extravio', 'donacion') and "ganaderia"."bajas"."causa" is distinct from 'otra')),
	CONSTRAINT "bajas_detalle_largo" CHECK (("ganaderia"."bajas"."detalle_de_causa" is null or (char_length("ganaderia"."bajas"."detalle_de_causa") between 1 and 300 and "ganaderia"."bajas"."detalle_de_causa" = btrim("ganaderia"."bajas"."detalle_de_causa")))),
	CONSTRAINT "bajas_peso_positivo" CHECK ("ganaderia"."bajas"."peso_kg" is null or "ganaderia"."bajas"."peso_kg" > 0),
	CONSTRAINT "bajas_observaciones_largo" CHECK (("ganaderia"."bajas"."observaciones" is null or (char_length("ganaderia"."bajas"."observaciones") between 1 and 500 and "ganaderia"."bajas"."observaciones" = btrim("ganaderia"."bajas"."observaciones")))),
	CONSTRAINT "bajas_anulacion_completa" CHECK (("ganaderia"."bajas"."estado" = 'anulado') = ("ganaderia"."bajas"."anulado_en" is not null) and ("ganaderia"."bajas"."anulado_en" is not null) = ("ganaderia"."bajas"."anulado_por" is not null) and ("ganaderia"."bajas"."anulado_por" is not null) = ("ganaderia"."bajas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "bajas_motivo_de_anulacion_rango" CHECK ("ganaderia"."bajas"."motivo_de_anulacion" is null or char_length("ganaderia"."bajas"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."bajas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."compras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"localidad_id" uuid NOT NULL,
	"proveedor_id" uuid,
	"proveedor" text NOT NULL,
	"cabezas" integer NOT NULL,
	"peso_total_kg" numeric(10, 2),
	"precio_total" numeric(14, 2),
	"moneda" char(3),
	"precio_incluye_iva" boolean,
	"guia_de_movilizacion" text,
	"fecha_de_la_guia" date,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "compras_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "compras_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "compras_estado_valido" CHECK ("ganaderia"."compras"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "compras_cabezas_positivas" CHECK ("ganaderia"."compras"."cabezas" > 0),
	CONSTRAINT "compras_peso_positivo" CHECK ("ganaderia"."compras"."peso_total_kg" is null or "ganaderia"."compras"."peso_total_kg" > 0),
	CONSTRAINT "compras_precio_positivo" CHECK ("ganaderia"."compras"."precio_total" is null or "ganaderia"."compras"."precio_total" > 0),
	CONSTRAINT "compras_precio_con_moneda_e_iva" CHECK (("ganaderia"."compras"."precio_total" is null) = ("ganaderia"."compras"."moneda" is null) and ("ganaderia"."compras"."precio_total" is null) = ("ganaderia"."compras"."precio_incluye_iva" is null)),
	CONSTRAINT "compras_proveedor_largo" CHECK (char_length("ganaderia"."compras"."proveedor") between 1 and 150),
	CONSTRAINT "compras_guia_largo" CHECK (("ganaderia"."compras"."guia_de_movilizacion" is null or (char_length("ganaderia"."compras"."guia_de_movilizacion") between 1 and 40 and "ganaderia"."compras"."guia_de_movilizacion" = btrim("ganaderia"."compras"."guia_de_movilizacion")))),
	CONSTRAINT "compras_fecha_de_la_guia_con_guia" CHECK ("ganaderia"."compras"."fecha_de_la_guia" is null or "ganaderia"."compras"."guia_de_movilizacion" is not null),
	CONSTRAINT "compras_observaciones_largo" CHECK (("ganaderia"."compras"."observaciones" is null or (char_length("ganaderia"."compras"."observaciones") between 1 and 300 and "ganaderia"."compras"."observaciones" = btrim("ganaderia"."compras"."observaciones")))),
	CONSTRAINT "compras_anulacion_completa" CHECK (("ganaderia"."compras"."estado" = 'anulado') = ("ganaderia"."compras"."anulado_en" is not null) and ("ganaderia"."compras"."anulado_en" is not null) = ("ganaderia"."compras"."anulado_por" is not null) and ("ganaderia"."compras"."anulado_por" is not null) = ("ganaderia"."compras"."motivo_de_anulacion" is not null)),
	CONSTRAINT "compras_motivo_de_anulacion_rango" CHECK ("ganaderia"."compras"."motivo_de_anulacion" is null or char_length("ganaderia"."compras"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."compras" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."lineas_de_compras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"compra_id" uuid NOT NULL,
	"linea_de_documento_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_compras_linea_unica" UNIQUE("empresa_id","linea_de_documento_id")
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_compras" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."documentos_de_respaldo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"numero" text NOT NULL,
	"fecha" date NOT NULL,
	"emitido_por" text NOT NULL,
	"archivo_id" uuid,
	"baja_id" uuid,
	"compra_id" uuid,
	"venta_id" uuid,
	"traslado_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "documentos_de_respaldo_clase_valida" CHECK ("ganaderia"."documentos_de_respaldo"."clase" in ('guia_de_movilizacion', 'acta_notarial', 'acta_administrativa', 'informe_veterinario', 'certificacion_de_denuncia', 'orden_o_acta_del_maga', 'carta_de_venta', 'certificado', 'otro')),
	CONSTRAINT "documentos_de_respaldo_un_dueno" CHECK (num_nonnulls("ganaderia"."documentos_de_respaldo"."baja_id", "ganaderia"."documentos_de_respaldo"."compra_id", "ganaderia"."documentos_de_respaldo"."venta_id", "ganaderia"."documentos_de_respaldo"."traslado_id") = 1),
	CONSTRAINT "documentos_de_respaldo_numero_largo" CHECK (char_length("ganaderia"."documentos_de_respaldo"."numero") between 1 and 60),
	CONSTRAINT "documentos_de_respaldo_emisor_largo" CHECK (char_length("ganaderia"."documentos_de_respaldo"."emitido_por") between 1 and 120)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."ventas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"fecha" date NOT NULL,
	"localidad_id" uuid NOT NULL,
	"cliente_id" uuid,
	"cliente" text NOT NULL,
	"cabezas" integer NOT NULL,
	"peso_total_kg" numeric(10, 2),
	"precio_por_kg" numeric(14, 4),
	"precio_total" numeric(14, 2),
	"moneda" char(3),
	"guia_de_movilizacion" text,
	"fecha_de_la_guia" date,
	"modulo_del_documento" text,
	"documento_de_venta_id" uuid,
	"ligada_en" timestamp with time zone,
	"ligada_por" uuid,
	"documento_anulado" boolean DEFAULT false NOT NULL,
	"documento_anulado_en" timestamp with time zone,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ventas_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "ventas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ventas_modulo_del_documento_valido" CHECK ("ganaderia"."ventas"."modulo_del_documento" is null or "ganaderia"."ventas"."modulo_del_documento" in ('libro-de-ventas', 'cuentas-por-cobrar')),
	CONSTRAINT "ventas_documento_con_modulo" CHECK (("ganaderia"."ventas"."modulo_del_documento" is null) = ("ganaderia"."ventas"."documento_de_venta_id" is null) and ("ganaderia"."ventas"."documento_de_venta_id" is null) = ("ganaderia"."ventas"."ligada_en" is null) and ("ganaderia"."ventas"."ligada_en" is null) = ("ganaderia"."ventas"."ligada_por" is null)),
	CONSTRAINT "ventas_estado_valido" CHECK ("ganaderia"."ventas"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "ventas_cabezas_positivas" CHECK ("ganaderia"."ventas"."cabezas" > 0),
	CONSTRAINT "ventas_peso_positivo" CHECK ("ganaderia"."ventas"."peso_total_kg" is null or "ganaderia"."ventas"."peso_total_kg" > 0),
	CONSTRAINT "ventas_precio_por_kg_positivo" CHECK ("ganaderia"."ventas"."precio_por_kg" is null or "ganaderia"."ventas"."precio_por_kg" > 0),
	CONSTRAINT "ventas_precio_positivo" CHECK ("ganaderia"."ventas"."precio_total" is null or "ganaderia"."ventas"."precio_total" > 0),
	CONSTRAINT "ventas_moneda_con_precio" CHECK (("ganaderia"."ventas"."moneda" is null) = ("ganaderia"."ventas"."precio_total" is null and "ganaderia"."ventas"."precio_por_kg" is null)),
	CONSTRAINT "ventas_cliente_largo" CHECK (char_length("ganaderia"."ventas"."cliente") between 1 and 150),
	CONSTRAINT "ventas_guia_largo" CHECK (("ganaderia"."ventas"."guia_de_movilizacion" is null or (char_length("ganaderia"."ventas"."guia_de_movilizacion") between 1 and 40 and "ganaderia"."ventas"."guia_de_movilizacion" = btrim("ganaderia"."ventas"."guia_de_movilizacion")))),
	CONSTRAINT "ventas_fecha_de_la_guia_con_guia" CHECK ("ganaderia"."ventas"."fecha_de_la_guia" is null or "ganaderia"."ventas"."guia_de_movilizacion" is not null),
	CONSTRAINT "ventas_observaciones_largo" CHECK (("ganaderia"."ventas"."observaciones" is null or (char_length("ganaderia"."ventas"."observaciones") between 1 and 300 and "ganaderia"."ventas"."observaciones" = btrim("ganaderia"."ventas"."observaciones")))),
	CONSTRAINT "ventas_anulacion_completa" CHECK (("ganaderia"."ventas"."estado" = 'anulado') = ("ganaderia"."ventas"."anulado_en" is not null) and ("ganaderia"."ventas"."anulado_en" is not null) = ("ganaderia"."ventas"."anulado_por" is not null) and ("ganaderia"."ventas"."anulado_por" is not null) = ("ganaderia"."ventas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "ventas_motivo_de_anulacion_rango" CHECK ("ganaderia"."ventas"."motivo_de_anulacion" is null or char_length("ganaderia"."ventas"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" DROP CONSTRAINT "animales_origen_valido";--> statement-breakpoint
ALTER TABLE "ganaderia"."animales_en_lotes" ADD COLUMN "cerrada_por_baja_id" uuid;--> statement-breakpoint
ALTER TABLE "ganaderia"."bajas" ADD CONSTRAINT "bajas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."bajas" ADD CONSTRAINT "bajas_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."bajas" ADD CONSTRAINT "bajas_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."bajas" ADD CONSTRAINT "bajas_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "ganaderia"."ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."compras" ADD CONSTRAINT "compras_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."compras" ADD CONSTRAINT "compras_proveedor_id_terceros_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."compras" ADD CONSTRAINT "compras_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."compras" ADD CONSTRAINT "compras_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_compras" ADD CONSTRAINT "lineas_de_compras_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_compras" ADD CONSTRAINT "lineas_de_compras_compra_fk" FOREIGN KEY ("compra_id","empresa_id") REFERENCES "ganaderia"."compras"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lineas_de_compras" ADD CONSTRAINT "lineas_de_compras_linea_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_baja_fk" FOREIGN KEY ("baja_id","empresa_id") REFERENCES "ganaderia"."bajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_compra_fk" FOREIGN KEY ("compra_id","empresa_id") REFERENCES "ganaderia"."compras"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "ganaderia"."ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."documentos_de_respaldo" ADD CONSTRAINT "documentos_de_respaldo_traslado_fk" FOREIGN KEY ("traslado_id","empresa_id") REFERENCES "ganaderia"."traslados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ADD CONSTRAINT "ventas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ADD CONSTRAINT "ventas_cliente_id_terceros_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ADD CONSTRAINT "ventas_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."ventas" ADD CONSTRAINT "ventas_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bajas_animal_vigente_unico" ON "ganaderia"."bajas" USING btree ("animal_id") WHERE "ganaderia"."bajas"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "bajas_movimiento_idx" ON "ganaderia"."bajas" USING btree ("empresa_id","fecha","tipo") WHERE "ganaderia"."bajas"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "bajas_venta_idx" ON "ganaderia"."bajas" USING btree ("venta_id") WHERE "ganaderia"."bajas"."venta_id" is not null;--> statement-breakpoint
CREATE INDEX "bajas_lote_idx" ON "ganaderia"."bajas" USING btree ("lote_id") WHERE "ganaderia"."bajas"."lote_id" is not null;--> statement-breakpoint
CREATE INDEX "compras_fecha_idx" ON "ganaderia"."compras" USING btree ("empresa_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "lineas_de_compras_documento_idx" ON "ganaderia"."lineas_de_compras" USING btree ("documento_de_compra_id");--> statement-breakpoint
CREATE INDEX "lineas_de_compras_compra_idx" ON "ganaderia"."lineas_de_compras" USING btree ("compra_id");--> statement-breakpoint
CREATE INDEX "documentos_de_respaldo_baja_idx" ON "ganaderia"."documentos_de_respaldo" USING btree ("baja_id") WHERE "ganaderia"."documentos_de_respaldo"."baja_id" is not null;--> statement-breakpoint
CREATE INDEX "documentos_de_respaldo_compra_idx" ON "ganaderia"."documentos_de_respaldo" USING btree ("compra_id") WHERE "ganaderia"."documentos_de_respaldo"."compra_id" is not null;--> statement-breakpoint
CREATE INDEX "documentos_de_respaldo_venta_idx" ON "ganaderia"."documentos_de_respaldo" USING btree ("venta_id") WHERE "ganaderia"."documentos_de_respaldo"."venta_id" is not null;--> statement-breakpoint
CREATE INDEX "documentos_de_respaldo_traslado_idx" ON "ganaderia"."documentos_de_respaldo" USING btree ("traslado_id") WHERE "ganaderia"."documentos_de_respaldo"."traslado_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "ventas_documento_unico" ON "ganaderia"."ventas" USING btree ("empresa_id","modulo_del_documento","documento_de_venta_id") WHERE "ganaderia"."ventas"."estado" = 'vigente' and "ganaderia"."ventas"."documento_de_venta_id" is not null;--> statement-breakpoint
CREATE INDEX "ventas_fecha_idx" ON "ganaderia"."ventas" USING btree ("empresa_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "ventas_sin_documento_idx" ON "ganaderia"."ventas" USING btree ("empresa_id","fecha") WHERE "ganaderia"."ventas"."estado" = 'vigente' and ("ganaderia"."ventas"."documento_de_venta_id" is null or "ganaderia"."ventas"."documento_anulado");--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_compra_fk" FOREIGN KEY ("compra_id","empresa_id") REFERENCES "ganaderia"."compras"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_baja_fk" FOREIGN KEY ("baja_id","empresa_id") REFERENCES "ganaderia"."bajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_origen_valido" CHECK ("ganaderia"."animales"."origen" in ('inventario_inicial', 'nacimiento', 'compra', 'otra', 'recibido_de_tercero'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."bajas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."bajas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (bajas.animal_id is null or exists (select 1 from ganaderia.animales p where p.id = bajas.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (bajas.animal_id is null or exists (select 1 from ganaderia.animales p where p.id = bajas.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "padre_lote_id" ON "ganaderia"."bajas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (bajas.lote_id is null or exists (select 1 from ganaderia.lotes p where p.id = bajas.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (bajas.lote_id is null or exists (select 1 from ganaderia.lotes p where p.id = bajas.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."compras" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."compras" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."lineas_de_compras" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_compra_id" ON "ganaderia"."lineas_de_compras" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.compras p where p.id = lineas_de_compras.compra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.compras p where p.id = lineas_de_compras.compra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."documentos_de_respaldo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_baja_id" ON "ganaderia"."documentos_de_respaldo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (documentos_de_respaldo.baja_id is null or exists (select 1 from ganaderia.bajas p where p.id = documentos_de_respaldo.baja_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (documentos_de_respaldo.baja_id is null or exists (select 1 from ganaderia.bajas p where p.id = documentos_de_respaldo.baja_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "padre_compra_id" ON "ganaderia"."documentos_de_respaldo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (documentos_de_respaldo.compra_id is null or exists (select 1 from ganaderia.compras p where p.id = documentos_de_respaldo.compra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (documentos_de_respaldo.compra_id is null or exists (select 1 from ganaderia.compras p where p.id = documentos_de_respaldo.compra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "padre_venta_id" ON "ganaderia"."documentos_de_respaldo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (documentos_de_respaldo.venta_id is null or exists (select 1 from ganaderia.ventas p where p.id = documentos_de_respaldo.venta_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (documentos_de_respaldo.venta_id is null or exists (select 1 from ganaderia.ventas p where p.id = documentos_de_respaldo.venta_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "padre_traslado_id" ON "ganaderia"."documentos_de_respaldo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (documentos_de_respaldo.traslado_id is null or exists (select 1 from ganaderia.traslados p where p.id = documentos_de_respaldo.traslado_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (documentos_de_respaldo.traslado_id is null or exists (select 1 from ganaderia.traslados p where p.id = documentos_de_respaldo.traslado_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."ventas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "ganaderia"."ventas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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