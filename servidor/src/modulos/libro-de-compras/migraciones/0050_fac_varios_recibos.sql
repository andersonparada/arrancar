CREATE TABLE "libro_de_compras"."recibos_de_factura" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"factura_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"primera_linea" integer NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recibos_de_factura_unico" UNIQUE("factura_id","recibo_id"),
	CONSTRAINT "recibos_de_factura_primera_linea_positiva" CHECK ("libro_de_compras"."recibos_de_factura"."primera_linea" >= 1),
	CONSTRAINT "recibos_de_factura_distintos" CHECK ("libro_de_compras"."recibos_de_factura"."factura_id" <> "libro_de_compras"."recibos_de_factura"."recibo_id")
);
--> statement-breakpoint
ALTER TABLE "libro_de_compras"."recibos_de_factura" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Las facturas ya enlazadas a un recibo pasan a la relación antes de quitar la columna.
INSERT INTO "libro_de_compras"."recibos_de_factura" ("empresa_id", "factura_id", "recibo_id", "primera_linea", "vigente", "creado_en", "actualizado_en", "creado_por", "actualizado_por")
SELECT "empresa_id", "id", "respalda_documento_id", 1, "estado" = 'vigente', "creado_en", "actualizado_en", "creado_por", "actualizado_por"
FROM "libro_de_compras"."documentos" WHERE "respalda_documento_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" DROP CONSTRAINT "documentos_respaldo_es_factura";--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" DROP CONSTRAINT "documentos_respalda_fk";
--> statement-breakpoint
DROP INDEX "libro_de_compras"."documentos_un_respaldo_vigente";--> statement-breakpoint
DROP INDEX "libro_de_compras"."documentos_respalda_idx";--> statement-breakpoint
ALTER TABLE "libro_de_compras"."recibos_de_factura" ADD CONSTRAINT "recibos_de_factura_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."recibos_de_factura" ADD CONSTRAINT "recibos_de_factura_factura_fk" FOREIGN KEY ("factura_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."recibos_de_factura" ADD CONSTRAINT "recibos_de_factura_recibo_fk" FOREIGN KEY ("recibo_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recibos_de_factura_un_respaldo_vigente" ON "libro_de_compras"."recibos_de_factura" USING btree ("recibo_id") WHERE "libro_de_compras"."recibos_de_factura"."vigente";--> statement-breakpoint
CREATE INDEX "recibos_de_factura_recibo_idx" ON "libro_de_compras"."recibos_de_factura" USING btree ("recibo_id");--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" DROP COLUMN "respalda_documento_id";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_compras"."recibos_de_factura" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);