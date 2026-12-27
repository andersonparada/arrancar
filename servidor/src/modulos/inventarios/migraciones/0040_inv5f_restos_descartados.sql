CREATE TABLE "inventarios"."restos_descartados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_de_compra_id" uuid NOT NULL,
	"linea_de_documento_id" uuid NOT NULL,
	"documento_de_nota_id" uuid,
	"linea_de_nota_id" uuid,
	"causa" text NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text NOT NULL,
	"fecha" date NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"devuelto_en" timestamp with time zone,
	"devuelto_por" uuid,
	"fecha_de_devolucion" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "restos_descartados_causa_valida" CHECK ("inventarios"."restos_descartados"."causa" in ('nota_de_credito', 'gasto', 'saldos_iniciales', 'sin_soporte')),
	CONSTRAINT "restos_descartados_monto_positivo" CHECK ("inventarios"."restos_descartados"."monto" > 0),
	CONSTRAINT "restos_descartados_motivo_largo" CHECK (char_length(btrim("inventarios"."restos_descartados"."motivo")) between 1 and 300),
	CONSTRAINT "restos_descartados_nota_de_la_causa" CHECK (("inventarios"."restos_descartados"."causa" = 'nota_de_credito') = ("inventarios"."restos_descartados"."linea_de_nota_id" is not null)),
	CONSTRAINT "restos_descartados_nota_completa" CHECK (("inventarios"."restos_descartados"."linea_de_nota_id" is null) = ("inventarios"."restos_descartados"."documento_de_nota_id" is null)),
	CONSTRAINT "restos_descartados_lineas_distintas" CHECK ("inventarios"."restos_descartados"."linea_de_nota_id" is distinct from "inventarios"."restos_descartados"."linea_de_documento_id"),
	CONSTRAINT "restos_descartados_devolucion" CHECK ((not "inventarios"."restos_descartados"."vigente") = ("inventarios"."restos_descartados"."devuelto_en" is not null))
);
--> statement-breakpoint
ALTER TABLE "inventarios"."restos_descartados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inventarios"."restos_descartados" ADD CONSTRAINT "restos_descartados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."restos_descartados" ADD CONSTRAINT "restos_descartados_linea_fk" FOREIGN KEY ("linea_de_documento_id","documento_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventarios"."restos_descartados" ADD CONSTRAINT "restos_descartados_nota_fk" FOREIGN KEY ("linea_de_nota_id","documento_de_nota_id","empresa_id") REFERENCES "libro_de_compras"."lineas_de_documento"("id","documento_id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "restos_descartados_linea_fecha_idx" ON "inventarios"."restos_descartados" USING btree ("linea_de_documento_id","fecha");--> statement-breakpoint
CREATE INDEX "restos_descartados_nota_fecha_idx" ON "inventarios"."restos_descartados" USING btree ("linea_de_nota_id","fecha") WHERE "inventarios"."restos_descartados"."linea_de_nota_id" is not null;--> statement-breakpoint
CREATE INDEX "restos_descartados_documento_idx" ON "inventarios"."restos_descartados" USING btree ("documento_de_compra_id");--> statement-breakpoint
CREATE INDEX "restos_descartados_documento_de_nota_idx" ON "inventarios"."restos_descartados" USING btree ("documento_de_nota_id") WHERE "inventarios"."restos_descartados"."documento_de_nota_id" is not null;--> statement-breakpoint
CREATE INDEX "restos_descartados_recientes_idx" ON "inventarios"."restos_descartados" USING btree ("empresa_id","creado_en","id") WHERE "inventarios"."restos_descartados"."vigente";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."restos_descartados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);