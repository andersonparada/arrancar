CREATE TABLE "cuentas_por_cobrar"."entradas_de_valores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"efectivo" numeric(14, 2) NOT NULL,
	"pago_de_compra_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "entradas_de_valores_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "entradas_de_valores_efectivo_positivo" CHECK ("cuentas_por_cobrar"."entradas_de_valores"."efectivo" > 0),
	CONSTRAINT "entradas_de_valores_estado_valido" CHECK ("cuentas_por_cobrar"."entradas_de_valores"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "entradas_de_valores_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."entradas_de_valores"."estado" = 'anulado') = ("cuentas_por_cobrar"."entradas_de_valores"."fecha_de_anulacion" is not null)
        and ("cuentas_por_cobrar"."entradas_de_valores"."fecha_de_anulacion" is null or "cuentas_por_cobrar"."entradas_de_valores"."fecha_de_anulacion" >= "cuentas_por_cobrar"."entradas_de_valores"."fecha")),
	CONSTRAINT "entradas_de_valores_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."entradas_de_valores"."motivo")) between 1 and 300),
	CONSTRAINT "entradas_de_valores_anulacion_completa" CHECK (("cuentas_por_cobrar"."entradas_de_valores"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."entradas_de_valores"."anulado_en", "cuentas_por_cobrar"."entradas_de_valores"."anulado_por", "cuentas_por_cobrar"."entradas_de_valores"."motivo_de_anulacion") = 3)),
	CONSTRAINT "entradas_de_valores_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."entradas_de_valores"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."entradas_de_valores"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."entradas_de_valores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" DROP CONSTRAINT "salidas_de_valores_destino_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD COLUMN "pago_de_compra_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."entradas_de_valores" ADD CONSTRAINT "entradas_de_valores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."entradas_de_valores" ADD CONSTRAINT "entradas_de_valores_pago_de_compra_fk" FOREIGN KEY ("pago_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."pagos_de_documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "entradas_de_valores_pago_de_compra_unico" ON "cuentas_por_cobrar"."entradas_de_valores" USING btree ("pago_de_compra_id") WHERE "cuentas_por_cobrar"."entradas_de_valores"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "entradas_de_valores_fecha_idx" ON "cuentas_por_cobrar"."entradas_de_valores" USING btree ("empresa_id","fecha");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_pago_de_compra_fk" FOREIGN KEY ("pago_de_compra_id","empresa_id") REFERENCES "libro_de_compras"."pagos_de_documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "salidas_de_valores_pago_de_compra_unico" ON "cuentas_por_cobrar"."salidas_de_valores" USING btree ("pago_de_compra_id") WHERE "cuentas_por_cobrar"."salidas_de_valores"."pago_de_compra_id" is not null and "cuentas_por_cobrar"."salidas_de_valores"."estado" = 'vigente';--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_compra_con_su_pago" CHECK (("cuentas_por_cobrar"."salidas_de_valores"."destino" = 'compra') = ("cuentas_por_cobrar"."salidas_de_valores"."pago_de_compra_id" is not null));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."salidas_de_valores" ADD CONSTRAINT "salidas_de_valores_destino_valido" CHECK ("cuentas_por_cobrar"."salidas_de_valores"."destino" in ('banco', 'gasto', 'dueno', 'planilla', 'proveedor', 'compra', 'otro'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."entradas_de_valores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);