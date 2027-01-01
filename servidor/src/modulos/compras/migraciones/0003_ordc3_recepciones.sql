CREATE TABLE "compras"."lineas_de_recepciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"recepcion_id" uuid NOT NULL,
	"linea_de_orden_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"cantidad_rechazada" numeric(14, 4) DEFAULT '0' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_recepciones_unica" UNIQUE("recepcion_id","linea_de_orden_id"),
	CONSTRAINT "lineas_de_recepciones_cantidades" CHECK ("compras"."lineas_de_recepciones"."cantidad" > 0 and "compras"."lineas_de_recepciones"."cantidad_rechazada" >= 0)
);
--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_recepciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "compras"."recepciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"recibio" text,
	"numero_de_vale" text,
	"observaciones" text,
	"documento_de_inventario_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulada_por" uuid,
	"anulada_en" timestamp with time zone,
	"motivo_de_anulacion" text,
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recepciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "recepciones_estado_valido" CHECK ("compras"."recepciones"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "recepciones_anulacion_completa" CHECK (("compras"."recepciones"."estado" = 'anulada') = ("compras"."recepciones"."anulada_por" is not null) and ("compras"."recepciones"."anulada_por" is null) = ("compras"."recepciones"."anulada_en" is null) and ("compras"."recepciones"."anulada_en" is null) = ("compras"."recepciones"."motivo_de_anulacion" is null)),
	CONSTRAINT "recepciones_recibio_largo" CHECK (("compras"."recepciones"."recibio" is null or (char_length("compras"."recepciones"."recibio") between 1 and 150 and "compras"."recepciones"."recibio" = btrim("compras"."recepciones"."recibio")))),
	CONSTRAINT "recepciones_vale_largo" CHECK (("compras"."recepciones"."numero_de_vale" is null or (char_length("compras"."recepciones"."numero_de_vale") between 1 and 60 and "compras"."recepciones"."numero_de_vale" = btrim("compras"."recepciones"."numero_de_vale")))),
	CONSTRAINT "recepciones_observaciones_largo" CHECK (("compras"."recepciones"."observaciones" is null or (char_length("compras"."recepciones"."observaciones") between 1 and 500 and "compras"."recepciones"."observaciones" = btrim("compras"."recepciones"."observaciones")))),
	CONSTRAINT "recepciones_motivo_largo" CHECK (("compras"."recepciones"."motivo_de_anulacion" is null or (char_length("compras"."recepciones"."motivo_de_anulacion") between 1 and 300 and "compras"."recepciones"."motivo_de_anulacion" = btrim("compras"."recepciones"."motivo_de_anulacion"))))
);
--> statement-breakpoint
ALTER TABLE "compras"."recepciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_recepciones" ADD CONSTRAINT "lineas_de_recepciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_recepciones" ADD CONSTRAINT "lineas_de_recepciones_recepcion_fk" FOREIGN KEY ("recepcion_id","empresa_id") REFERENCES "compras"."recepciones"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."lineas_de_recepciones" ADD CONSTRAINT "lineas_de_recepciones_linea_de_orden_fk" FOREIGN KEY ("linea_de_orden_id","empresa_id") REFERENCES "compras"."lineas_de_ordenes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."recepciones" ADD CONSTRAINT "recepciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."recepciones" ADD CONSTRAINT "recepciones_orden_fk" FOREIGN KEY ("orden_id","empresa_id") REFERENCES "compras"."ordenes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras"."recepciones" ADD CONSTRAINT "recepciones_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lineas_de_recepciones_empresa_idx" ON "compras"."lineas_de_recepciones" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "lineas_de_recepciones_linea_idx" ON "compras"."lineas_de_recepciones" USING btree ("linea_de_orden_id","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recepciones_clave_unica" ON "compras"."recepciones" USING btree ("empresa_id","clave_de_idempotencia");--> statement-breakpoint
CREATE INDEX "recepciones_orden_idx" ON "compras"."recepciones" USING btree ("orden_id","empresa_id");--> statement-breakpoint
CREATE INDEX "recepciones_documento_de_inventario_idx" ON "compras"."recepciones" USING btree ("documento_de_inventario_id","empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."lineas_de_recepciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_recepcion_id" ON "compras"."lineas_de_recepciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.recepciones p where p.id = lineas_de_recepciones.recepcion_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.recepciones p where p.id = lineas_de_recepciones.recepcion_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "compras"."recepciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_orden_id" ON "compras"."recepciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from compras.ordenes p where p.id = recepciones.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from compras.ordenes p where p.id = recepciones.orden_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));