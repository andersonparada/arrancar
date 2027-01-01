CREATE TABLE "inventarios"."calculos_de_merma" (
	"empresa_id" uuid NOT NULL,
	"ajuste_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"articulo_del_margen_id" uuid NOT NULL,
	"porcentaje" numeric(6, 3) NOT NULL,
	"conteo_anterior_id" uuid,
	"desde" timestamp with time zone,
	"hasta" timestamp with time zone NOT NULL,
	"vendido" numeric(16, 4) NOT NULL,
	"falto" numeric(16, 4) NOT NULL,
	"tope" numeric(16, 4) NOT NULL,
	"sin_merma_por" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "calculos_de_merma_pk" PRIMARY KEY("empresa_id","ajuste_id","articulo_id"),
	CONSTRAINT "calculos_de_merma_cantidades" CHECK ("inventarios"."calculos_de_merma"."vendido" >= 0 and "inventarios"."calculos_de_merma"."falto" >= 0 and "inventarios"."calculos_de_merma"."tope" >= 0),
	CONSTRAINT "calculos_de_merma_sin_merma_por" CHECK ("inventarios"."calculos_de_merma"."sin_merma_por" in ('sin_conteo_anterior', 'falta_dictamen', 'ajuste_pendiente', 'sin_ventas'))
);
--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" DROP CONSTRAINT "lineas_de_ajuste_causa";--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "iva_por_confirmar" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ADD CONSTRAINT "calculos_de_merma_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ADD CONSTRAINT "calculos_de_merma_ajuste_fk" FOREIGN KEY ("ajuste_id","empresa_id") REFERENCES "inventarios"."ajustes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ADD CONSTRAINT "calculos_de_merma_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ADD CONSTRAINT "calculos_de_merma_margen_fk" FOREIGN KEY ("articulo_del_margen_id","empresa_id") REFERENCES "inventarios"."articulos_del_margen"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."calculos_de_merma" ADD CONSTRAINT "calculos_de_merma_conteo_anterior_fk" FOREIGN KEY ("conteo_anterior_id","empresa_id") REFERENCES "inventarios"."conteos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "calculos_de_merma_ajuste_idx" ON "inventarios"."calculos_de_merma" USING btree ("ajuste_id");--> statement-breakpoint
CREATE INDEX "calculos_de_merma_margen_idx" ON "inventarios"."calculos_de_merma" USING btree ("articulo_del_margen_id");--> statement-breakpoint
CREATE INDEX "lineas_de_ajuste_iva_por_confirmar_idx" ON "inventarios"."lineas_de_ajuste" USING btree ("empresa_id","ajuste_id") WHERE "inventarios"."lineas_de_ajuste"."iva_por_confirmar" and "inventarios"."lineas_de_ajuste"."con_soporte" is not true;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_iva_por_confirmar_solo_merma" CHECK (not "inventarios"."lineas_de_ajuste"."iva_por_confirmar" or ("inventarios"."lineas_de_ajuste"."causa" = 'merma_normal' and not "inventarios"."lineas_de_ajuste"."requiere_factura"));--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_causa" CHECK ("inventarios"."lineas_de_ajuste"."causa" in ('perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto', 'sin_causa_exceptuada', 'sobrante', 'error_de_registro', 'merma_normal'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."calculos_de_merma" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);