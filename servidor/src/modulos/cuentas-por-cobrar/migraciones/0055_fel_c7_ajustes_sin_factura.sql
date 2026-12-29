CREATE TABLE "cuentas_por_cobrar"."ajustes_sin_factura" (
	"venta_id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_sin_factura" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_sin_factura" ADD CONSTRAINT "ajustes_sin_factura_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_sin_factura" ADD CONSTRAINT "ajustes_sin_factura_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_sin_factura_empresa_idx" ON "cuentas_por_cobrar"."ajustes_sin_factura" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."ajustes_sin_factura" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);