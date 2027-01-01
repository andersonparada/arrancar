CREATE TABLE "inventarios"."cierres_de_entradas_por_facturar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"clase_de_baja" text NOT NULL,
	"motivo" text NOT NULL,
	"soporte" text NOT NULL,
	"fecha" date NOT NULL,
	"documento_de_ajuste_id" uuid,
	"vigente" boolean DEFAULT true NOT NULL,
	"deshecho_en" timestamp with time zone,
	"deshecho_por" uuid,
	"motivo_de_deshacer" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cierres_por_facturar_montos" CHECK ("inventarios"."cierres_de_entradas_por_facturar"."cantidad" > 0 and "inventarios"."cierres_de_entradas_por_facturar"."monto" >= 0),
	CONSTRAINT "cierres_por_facturar_clase" CHECK ("inventarios"."cierres_de_entradas_por_facturar"."clase_de_baja" in ('bonificacion', 'regalo', 'deuda_perdonada')),
	CONSTRAINT "cierres_por_facturar_textos" CHECK (char_length(btrim("inventarios"."cierres_de_entradas_por_facturar"."motivo")) between 1 and 300 and char_length(btrim("inventarios"."cierres_de_entradas_por_facturar"."soporte")) between 1 and 150),
	CONSTRAINT "cierres_por_facturar_deshecho_completo" CHECK ((not "inventarios"."cierres_de_entradas_por_facturar"."vigente") = ("inventarios"."cierres_de_entradas_por_facturar"."deshecho_en" is not null and "inventarios"."cierres_de_entradas_por_facturar"."deshecho_por" is not null and "inventarios"."cierres_de_entradas_por_facturar"."motivo_de_deshacer" is not null))
);
--> statement-breakpoint
ALTER TABLE "inventarios"."cierres_de_entradas_por_facturar" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."facturas_de_entradas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"motivo_de_la_diferencia" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "facturas_de_entradas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "facturas_de_entradas_estado" CHECK ("inventarios"."facturas_de_entradas"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "facturas_de_entradas_anulacion_completa" CHECK (("inventarios"."facturas_de_entradas"."estado" = 'anulado') = ("inventarios"."facturas_de_entradas"."anulado_en" is not null and "inventarios"."facturas_de_entradas"."anulado_por" is not null and "inventarios"."facturas_de_entradas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "facturas_de_entradas_motivos_largo" CHECK (coalesce(char_length("inventarios"."facturas_de_entradas"."motivo_de_anulacion"), 1) between 1 and 300 and coalesce(char_length("inventarios"."facturas_de_entradas"."motivo_de_la_diferencia"), 1) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "inventarios"."facturas_de_entradas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventarios"."renglones_de_facturas_de_entradas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"factura_de_entrada_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"linea_de_documento_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"costo_recibido" numeric(14, 2) NOT NULL,
	"costo_facturado" numeric(14, 2) NOT NULL,
	"documento_de_ajuste_id" uuid,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_facturas_montos" CHECK ("inventarios"."renglones_de_facturas_de_entradas"."cantidad" > 0 and "inventarios"."renglones_de_facturas_de_entradas"."costo_recibido" >= 0 and "inventarios"."renglones_de_facturas_de_entradas"."costo_facturado" >= 0),
	CONSTRAINT "renglones_de_facturas_ajuste_solo_si_cambia" CHECK (("inventarios"."renglones_de_facturas_de_entradas"."costo_recibido" = "inventarios"."renglones_de_facturas_de_entradas"."costo_facturado") = ("inventarios"."renglones_de_facturas_de_entradas"."documento_de_ajuste_id" is null))
);
--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."cierres_de_entradas_por_facturar" ADD CONSTRAINT "cierres_de_entradas_por_facturar_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."cierres_de_entradas_por_facturar" ADD CONSTRAINT "cierres_por_facturar_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."cierres_de_entradas_por_facturar" ADD CONSTRAINT "cierres_por_facturar_ajuste_fk" FOREIGN KEY ("documento_de_ajuste_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."facturas_de_entradas" ADD CONSTRAINT "facturas_de_entradas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."facturas_de_entradas" ADD CONSTRAINT "facturas_de_entradas_compra_fk" FOREIGN KEY ("documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ADD CONSTRAINT "renglones_de_facturas_de_entradas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ADD CONSTRAINT "renglones_de_facturas_cabecera_fk" FOREIGN KEY ("factura_de_entrada_id","empresa_id") REFERENCES "inventarios"."facturas_de_entradas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ADD CONSTRAINT "renglones_de_facturas_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ADD CONSTRAINT "renglones_de_facturas_linea_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."renglones_de_facturas_de_entradas" ADD CONSTRAINT "renglones_de_facturas_ajuste_fk" FOREIGN KEY ("documento_de_ajuste_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cierres_por_facturar_movimiento_idx" ON "inventarios"."cierres_de_entradas_por_facturar" USING btree ("movimiento_id") WHERE "inventarios"."cierres_de_entradas_por_facturar"."vigente";--> statement-breakpoint
CREATE INDEX "facturas_de_entradas_compra_idx" ON "inventarios"."facturas_de_entradas" USING btree ("documento_de_compra_id");--> statement-breakpoint
CREATE INDEX "renglones_de_facturas_cabecera_idx" ON "inventarios"."renglones_de_facturas_de_entradas" USING btree ("factura_de_entrada_id");--> statement-breakpoint
CREATE INDEX "renglones_de_facturas_movimiento_idx" ON "inventarios"."renglones_de_facturas_de_entradas" USING btree ("movimiento_id") WHERE "inventarios"."renglones_de_facturas_de_entradas"."vigente";--> statement-breakpoint
CREATE INDEX "renglones_de_facturas_linea_idx" ON "inventarios"."renglones_de_facturas_de_entradas" USING btree ("linea_de_documento_id") WHERE "inventarios"."renglones_de_facturas_de_entradas"."vigente";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."cierres_de_entradas_por_facturar" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."facturas_de_entradas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."renglones_de_facturas_de_entradas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);