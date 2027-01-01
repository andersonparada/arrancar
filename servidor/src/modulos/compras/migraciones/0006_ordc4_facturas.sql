CREATE TABLE "compras"."excepciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text NOT NULL,
	"aceptada_por" uuid NOT NULL,
	"propia" boolean NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "excepciones_clase" CHECK ("compras"."excepciones"."clase" in ('precio', 'cantidad', 'sin_recibir')),
	CONSTRAINT "excepciones_motivo_largo" CHECK (("compras"."excepciones"."motivo" is null or (char_length("compras"."excepciones"."motivo") between 1 and 300 and "compras"."excepciones"."motivo" = btrim("compras"."excepciones"."motivo"))))
);
--> statement-breakpoint
ALTER TABLE "compras"."excepciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "compras"."facturas_de_ordenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"liga_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"linea_de_orden_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"linea_de_documento_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"costo" numeric(14, 2) NOT NULL,
	"total_en_moneda" numeric(14, 2),
	"signo" smallint NOT NULL,
	"repone" boolean,
	"vigente" boolean DEFAULT true NOT NULL,
	"factura_de_entrada_id" uuid,
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"soltada_por" uuid,
	"soltada_en" timestamp with time zone,
	"motivo_de_soltar" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "facturas_de_ordenes_signo" CHECK ("compras"."facturas_de_ordenes"."signo" in (1, -1)),
	CONSTRAINT "facturas_de_ordenes_cantidades" CHECK ("compras"."facturas_de_ordenes"."cantidad" >= 0 and "compras"."facturas_de_ordenes"."total" > 0 and "compras"."facturas_de_ordenes"."costo" >= 0 and "compras"."facturas_de_ordenes"."costo" <= "compras"."facturas_de_ordenes"."total"),
	CONSTRAINT "facturas_de_ordenes_reposicion" CHECK (("compras"."facturas_de_ordenes"."repone" is not null) = ("compras"."facturas_de_ordenes"."signo" = -1 and "compras"."facturas_de_ordenes"."cantidad" > 0)),
	CONSTRAINT "facturas_de_ordenes_soltada_completa" CHECK ("compras"."facturas_de_ordenes"."vigente" = ("compras"."facturas_de_ordenes"."soltada_por" is null) and ("compras"."facturas_de_ordenes"."soltada_por" is null) = ("compras"."facturas_de_ordenes"."soltada_en" is null) and ("compras"."facturas_de_ordenes"."soltada_en" is null) = ("compras"."facturas_de_ordenes"."motivo_de_soltar" is null)),
	CONSTRAINT "facturas_de_ordenes_motivo_largo" CHECK (("compras"."facturas_de_ordenes"."motivo_de_soltar" is null or (char_length("compras"."facturas_de_ordenes"."motivo_de_soltar") between 1 and 300 and "compras"."facturas_de_ordenes"."motivo_de_soltar" = btrim("compras"."facturas_de_ordenes"."motivo_de_soltar"))))
);
--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "compras"."excepciones" ADD CONSTRAINT "excepciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."excepciones" ADD CONSTRAINT "excepciones_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "compras"."ordenes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."excepciones" ADD CONSTRAINT "excepciones_documento_fk" FOREIGN KEY ("documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "compras"."ordenes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_linea_fk" FOREIGN KEY ("linea_de_orden_id","empresa_id") REFERENCES "compras"."lineas_de_ordenes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_documento_fk" FOREIGN KEY ("documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_linea_de_documento_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."facturas_de_ordenes" ADD CONSTRAINT "facturas_de_ordenes_liga_de_entrada_fk" FOREIGN KEY ("factura_de_entrada_id","empresa_id") REFERENCES "inventarios"."facturas_de_entradas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "excepciones_empresa_idx" ON "compras"."excepciones" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "excepciones_orden_idx" ON "compras"."excepciones" USING btree ("orden_id","empresa_id");--> statement-breakpoint
CREATE INDEX "excepciones_documento_idx" ON "compras"."excepciones" USING btree ("documento_de_compra_id","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "facturas_de_ordenes_vigente_unica" ON "compras"."facturas_de_ordenes" USING btree ("linea_de_orden_id","linea_de_documento_id") WHERE "compras"."facturas_de_ordenes"."vigente";--> statement-breakpoint
CREATE UNIQUE INDEX "facturas_de_ordenes_clave_unica" ON "compras"."facturas_de_ordenes" USING btree ("empresa_id","clave_de_idempotencia","linea_de_orden_id","linea_de_documento_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_empresa_idx" ON "compras"."facturas_de_ordenes" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_liga_idx" ON "compras"."facturas_de_ordenes" USING btree ("liga_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_orden_idx" ON "compras"."facturas_de_ordenes" USING btree ("orden_id","empresa_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_linea_idx" ON "compras"."facturas_de_ordenes" USING btree ("linea_de_orden_id","empresa_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_documento_idx" ON "compras"."facturas_de_ordenes" USING btree ("documento_de_compra_id","empresa_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_linea_de_documento_idx" ON "compras"."facturas_de_ordenes" USING btree ("linea_de_documento_id");--> statement-breakpoint
CREATE INDEX "facturas_de_ordenes_liga_de_entrada_idx" ON "compras"."facturas_de_ordenes" USING btree ("factura_de_entrada_id","empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."excepciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "compras"."excepciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.ordenes p where p.id = excepciones.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.ordenes p where p.id = excepciones.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."facturas_de_ordenes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "compras"."facturas_de_ordenes" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.ordenes p where p.id = facturas_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.ordenes p where p.id = facturas_de_ordenes.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));