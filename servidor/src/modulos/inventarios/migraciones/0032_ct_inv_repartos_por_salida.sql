CREATE TABLE "inventarios"."repartos_por_salida" (
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"movimiento_de_entrada_id" uuid NOT NULL,
	"movimiento_de_salida_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "repartos_por_salida_pk" PRIMARY KEY("documento_id","movimiento_de_entrada_id","movimiento_de_salida_id"),
	CONSTRAINT "repartos_por_salida_monto" CHECK ("inventarios"."repartos_por_salida"."monto" <> 0),
	CONSTRAINT "repartos_por_salida_distintos" CHECK ("inventarios"."repartos_por_salida"."movimiento_de_entrada_id" <> "inventarios"."repartos_por_salida"."movimiento_de_salida_id")
);
--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ADD CONSTRAINT "repartos_por_salida_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ADD CONSTRAINT "repartos_por_salida_reparto_fk" FOREIGN KEY ("documento_id","movimiento_de_entrada_id") REFERENCES "inventarios"."repartos_de_costo"("documento_id","movimiento_de_entrada_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ADD CONSTRAINT "repartos_por_salida_documento_fk" FOREIGN KEY ("documento_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ADD CONSTRAINT "repartos_por_salida_entrada_fk" FOREIGN KEY ("movimiento_de_entrada_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."repartos_por_salida" ADD CONSTRAINT "repartos_por_salida_salida_fk" FOREIGN KEY ("movimiento_de_salida_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "repartos_por_salida_entrada_idx" ON "inventarios"."repartos_por_salida" USING btree ("movimiento_de_entrada_id");--> statement-breakpoint
CREATE INDEX "repartos_por_salida_salida_idx" ON "inventarios"."repartos_por_salida" USING btree ("movimiento_de_salida_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."repartos_por_salida" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);