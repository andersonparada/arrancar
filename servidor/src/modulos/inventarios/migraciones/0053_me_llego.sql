CREATE TABLE "inventarios"."entradas_por_facturar" (
	"movimiento_id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"origen_del_costo" text NOT NULL,
	"monto_escrito" numeric(14, 2),
	"precio_con_iva" boolean NOT NULL,
	"tratamiento_de_iva" text NOT NULL,
	"regimen_del_proveedor" text,
	"regimen_de_la_empresa" text,
	"iva_estimado" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "entradas_por_facturar_origen" CHECK ("inventarios"."entradas_por_facturar"."origen_del_costo" in ('escrito', 'orden', 'ultima_compra', 'promedio')),
	CONSTRAINT "entradas_por_facturar_tratamiento" CHECK ("inventarios"."entradas_por_facturar"."tratamiento_de_iva" in ('con_credito', 'empresa_sin_credito', 'proveedor_sin_credito', 'regimen_desconocido')),
	CONSTRAINT "entradas_por_facturar_iva" CHECK ("inventarios"."entradas_por_facturar"."iva_estimado" >= 0)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."entradas_por_facturar" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."fotos_reemplazadas_de_vales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"archivo_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "fotos_reemplazadas_motivo" CHECK (char_length(btrim("inventarios"."fotos_reemplazadas_de_vales"."motivo")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."fotos_reemplazadas_de_vales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."renglones_sin_precio" (
	"documento_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"empresa_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"lote_id" uuid,
	"cantidad" numeric(14, 4) NOT NULL,
	"cantidad_escrita" numeric(14, 4) NOT NULL,
	"unidad_escrita_id" uuid NOT NULL,
	"monto_escrito" numeric(14, 2),
	"precio_con_iva" boolean NOT NULL,
	"combustible_id" uuid,
	"galones" numeric(12, 4),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_sin_precio_pk" PRIMARY KEY("documento_id","orden"),
	CONSTRAINT "renglones_sin_precio_cantidad" CHECK ("inventarios"."renglones_sin_precio"."cantidad" > 0 and "inventarios"."renglones_sin_precio"."cantidad_escrita" > 0),
	CONSTRAINT "renglones_sin_precio_monto" CHECK ("inventarios"."renglones_sin_precio"."monto_escrito" is null or "inventarios"."renglones_sin_precio"."monto_escrito" > 0)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" DROP CONSTRAINT "documentos_clase_valida";--> statement-breakpoint
ALTER TABLE "inventarios"."movimientos" DROP CONSTRAINT "movimientos_monto_de_nota";--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "proveedor_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "cuenta_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "numero_de_vale" text;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "archivo_del_vale_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "clave_de_idempotencia" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD COLUMN "hash_del_contenido" text;--> statement-breakpoint
ALTER TABLE "inventarios"."entradas_por_facturar" ADD CONSTRAINT "entradas_por_facturar_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."entradas_por_facturar" ADD CONSTRAINT "entradas_por_facturar_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."fotos_reemplazadas_de_vales" ADD CONSTRAINT "fotos_reemplazadas_de_vales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."fotos_reemplazadas_de_vales" ADD CONSTRAINT "fotos_reemplazadas_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."fotos_reemplazadas_de_vales" ADD CONSTRAINT "fotos_reemplazadas_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ADD CONSTRAINT "renglones_sin_precio_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ADD CONSTRAINT "renglones_sin_precio_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ADD CONSTRAINT "renglones_sin_precio_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ADD CONSTRAINT "renglones_sin_precio_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_sin_precio" ADD CONSTRAINT "renglones_sin_precio_unidad_fk" FOREIGN KEY ("unidad_escrita_id","empresa_id") REFERENCES "inventarios"."unidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fotos_reemplazadas_documento_idx" ON "inventarios"."fotos_reemplazadas_de_vales" USING btree ("documento_id");--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_proveedor_fk" FOREIGN KEY ("proveedor_id","cuenta_id") REFERENCES "terceros"."proveedores"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_foto_del_vale_fk" FOREIGN KEY ("archivo_del_vale_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_vale_unico" ON "inventarios"."documentos" USING btree ("empresa_id","proveedor_id",lower("numero_de_vale")) WHERE "inventarios"."documentos"."numero_de_vale" is not null and "inventarios"."documentos"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_clave_unica" ON "inventarios"."documentos" USING btree ("empresa_id","creado_por","clave_de_idempotencia") WHERE "inventarios"."documentos"."clave_de_idempotencia" is not null;--> statement-breakpoint
CREATE INDEX "documentos_por_facturar_idx" ON "inventarios"."documentos" USING btree ("empresa_id","proveedor_id","fecha") WHERE "inventarios"."documentos"."clase" = 'entrada_por_facturar' and "inventarios"."documentos"."estado" = 'vigente';--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_proveedor_segun_clase" CHECK (("inventarios"."documentos"."clase" in ('entrada_por_facturar', 'devolucion_por_facturar')) = ("inventarios"."documentos"."proveedor_id" is not null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_proveedor_completo" CHECK (("inventarios"."documentos"."proveedor_id" is null) = ("inventarios"."documentos"."cuenta_id" is null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_vale_solo_en_entrada" CHECK (("inventarios"."documentos"."numero_de_vale" is null and "inventarios"."documentos"."archivo_del_vale_id" is null) or "inventarios"."documentos"."clase" = 'entrada_por_facturar');--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_vale_largo" CHECK ("inventarios"."documentos"."numero_de_vale" is null or char_length(btrim("inventarios"."documentos"."numero_de_vale")) between 1 and 60);--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_devolucion_sin_factura_con_entrada" CHECK ("inventarios"."documentos"."clase" <> 'devolucion_por_facturar' or "inventarios"."documentos"."documento_relacionado_id" is not null);--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_clave_con_huella" CHECK (("inventarios"."documentos"."clave_de_idempotencia" is null) = ("inventarios"."documentos"."hash_del_contenido" is null));--> statement-breakpoint
ALTER TABLE "inventarios"."documentos" ADD CONSTRAINT "documentos_clase_valida" CHECK ("inventarios"."documentos"."clase" in ('saldo_inicial', 'entrada_manual', 'salida_por_consumo', 'recepcion_de_compra', 'devolucion_a_proveedor', 'rebaja_de_costo', 'costo_adicional', 'salida_de_traslado', 'entrada_de_traslado', 'salida_especial', 'ajuste', 'salida_por_venta', 'devolucion_de_venta', 'salida_a_produccion', 'entrada_de_produccion', 'devolucion_de_obra', 'entrada_por_facturar', 'devolucion_por_facturar', 'correccion_de_produccion'));--> statement-breakpoint
ALTER TABLE "inventarios"."movimientos" ADD CONSTRAINT "movimientos_monto_de_nota" CHECK ("inventarios"."movimientos"."monto_de_nota" is null or ("inventarios"."movimientos"."monto_de_nota" >= 0 and "inventarios"."movimientos"."tipo" = 'salida' and ("inventarios"."movimientos"."linea_de_documento_de_compra_id" is not null or "inventarios"."movimientos"."movimiento_de_origen_id" is not null)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."entradas_por_facturar" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."fotos_reemplazadas_de_vales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."renglones_sin_precio" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);