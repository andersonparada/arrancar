CREATE TABLE "cuentas_por_cobrar"."sustituciones_anuladas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"sustituido_por_id" uuid NOT NULL,
	"desde" date NOT NULL,
	"hasta" date NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "sustituciones_anuladas_tramo_valido" CHECK ("cuentas_por_cobrar"."sustituciones_anuladas"."hasta" >= "cuentas_por_cobrar"."sustituciones_anuladas"."desde")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."sustituciones_anuladas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ALTER COLUMN "forma_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ALTER COLUMN "clase_de_forma" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ALTER COLUMN "certificacion_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ALTER COLUMN "origen_de_certificacion" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD COLUMN "documento_de_libro_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."sustituciones_anuladas" ADD CONSTRAINT "sustituciones_anuladas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."sustituciones_anuladas" ADD CONSTRAINT "sustituciones_anuladas_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."sustituciones_anuladas" ADD CONSTRAINT "sustituciones_anuladas_factura_fk" FOREIGN KEY ("sustituido_por_id","empresa_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sustituciones_anuladas_documento_idx" ON "cuentas_por_cobrar"."sustituciones_anuladas" USING btree ("documento_id","empresa_id");--> statement-breakpoint
CREATE INDEX "sustituciones_anuladas_factura_idx" ON "cuentas_por_cobrar"."sustituciones_anuladas" USING btree ("sustituido_por_id","empresa_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_documento_de_libro_fk" FOREIGN KEY ("documento_de_libro_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "regularizaciones_documento_de_libro_idx" ON "cuentas_por_cobrar"."regularizaciones" USING btree ("documento_de_libro_id","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "regularizaciones_documento_de_libro_vigente_unico" ON "cuentas_por_cobrar"."regularizaciones" USING btree ("documento_de_libro_id") WHERE "cuentas_por_cobrar"."regularizaciones"."estado" = 'vigente';--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_con_factura" CHECK (num_nonnulls("cuentas_por_cobrar"."regularizaciones"."certificacion_id", "cuentas_por_cobrar"."regularizaciones"."documento_de_libro_id") >= 1);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_certificacion_completa" CHECK (num_nonnulls("cuentas_por_cobrar"."regularizaciones"."certificacion_id", "cuentas_por_cobrar"."regularizaciones"."origen_de_certificacion") in (0, 2));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."regularizaciones" ADD CONSTRAINT "regularizaciones_forma_completa" CHECK (num_nonnulls("cuentas_por_cobrar"."regularizaciones"."forma_id", "cuentas_por_cobrar"."regularizaciones"."clase_de_forma") in (0, 2));--> statement-breakpoint
DROP POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."regularizacion_ventas" CASCADE;--> statement-breakpoint
DROP POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."regularizaciones" CASCADE;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."sustituciones_anuladas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);