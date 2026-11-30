CREATE TABLE "libro_de_compras"."disputas_de_anulacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"causa_del_documento" text DEFAULT 'fel_anulada_por_el_emisor' NOT NULL,
	"motivo" text NOT NULL,
	"prueba_de_pago" text NOT NULL,
	"archivo_de_prueba_id" uuid,
	"periodo_limite" date NOT NULL,
	"situacion" text DEFAULT 'abierta' NOT NULL,
	"documento_nuevo_id" uuid,
	"motivo_del_cierre" text,
	"cerrada_en" timestamp with time zone,
	"cerrada_por" uuid,
	"origen" text DEFAULT 'libro-de-compras' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "disputas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "disputas_situacion_valida" CHECK ("libro_de_compras"."disputas_de_anulacion"."situacion" in ('abierta', 'retirada', 'aclarada')),
	CONSTRAINT "disputas_origen_valido" CHECK ("libro_de_compras"."disputas_de_anulacion"."origen" in ('libro-de-compras', 'caja-chica', 'cuentas-por-pagar', 'cuentas-por-liquidar')),
	CONSTRAINT "disputas_causa_constante" CHECK ("libro_de_compras"."disputas_de_anulacion"."causa_del_documento" = 'fel_anulada_por_el_emisor'),
	CONSTRAINT "disputas_cierre_completo" CHECK (("libro_de_compras"."disputas_de_anulacion"."situacion" = 'abierta') = ("libro_de_compras"."disputas_de_anulacion"."cerrada_en" is null) and ("libro_de_compras"."disputas_de_anulacion"."cerrada_en" is null) = ("libro_de_compras"."disputas_de_anulacion"."motivo_del_cierre" is null)),
	CONSTRAINT "disputas_aclarada_con_documento" CHECK (("libro_de_compras"."disputas_de_anulacion"."situacion" = 'aclarada') = ("libro_de_compras"."disputas_de_anulacion"."documento_nuevo_id" is not null)),
	CONSTRAINT "disputas_periodo_primer_dia" CHECK ("libro_de_compras"."disputas_de_anulacion"."periodo_limite" = date_trunc('month', "libro_de_compras"."disputas_de_anulacion"."periodo_limite")::date),
	CONSTRAINT "disputas_motivo_rango" CHECK (("libro_de_compras"."disputas_de_anulacion"."motivo" is null or (char_length("libro_de_compras"."disputas_de_anulacion"."motivo") between 1 and 300 and "libro_de_compras"."disputas_de_anulacion"."motivo" = btrim("libro_de_compras"."disputas_de_anulacion"."motivo")))),
	CONSTRAINT "disputas_prueba_de_pago_rango" CHECK (("libro_de_compras"."disputas_de_anulacion"."prueba_de_pago" is null or (char_length("libro_de_compras"."disputas_de_anulacion"."prueba_de_pago") between 1 and 300 and "libro_de_compras"."disputas_de_anulacion"."prueba_de_pago" = btrim("libro_de_compras"."disputas_de_anulacion"."prueba_de_pago")))),
	CONSTRAINT "disputas_motivo_del_cierre_rango" CHECK (("libro_de_compras"."disputas_de_anulacion"."motivo_del_cierre" is null or (char_length("libro_de_compras"."disputas_de_anulacion"."motivo_del_cierre") between 1 and 300 and "libro_de_compras"."disputas_de_anulacion"."motivo_del_cierre" = btrim("libro_de_compras"."disputas_de_anulacion"."motivo_del_cierre"))))
);
--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."documentos" ADD CONSTRAINT "documentos_anulado_por_causa_unico" UNIQUE("id","empresa_id","causa_de_anulacion");--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ADD CONSTRAINT "disputas_de_anulacion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ADD CONSTRAINT "disputas_de_anulacion_archivo_de_prueba_id_archivos_id_fk" FOREIGN KEY ("archivo_de_prueba_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ADD CONSTRAINT "disputas_de_anulacion_cerrada_por_usuarios_id_fk" FOREIGN KEY ("cerrada_por") REFERENCES "core"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ADD CONSTRAINT "disputas_documento_fk" FOREIGN KEY ("documento_id","empresa_id","causa_del_documento") REFERENCES "libro_de_compras"."documentos"("id","empresa_id","causa_de_anulacion") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "libro_de_compras"."disputas_de_anulacion" ADD CONSTRAINT "disputas_documento_nuevo_fk" FOREIGN KEY ("documento_nuevo_id","empresa_id") REFERENCES "libro_de_compras"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "disputas_una_abierta_por_documento" ON "libro_de_compras"."disputas_de_anulacion" USING btree ("documento_id") WHERE "libro_de_compras"."disputas_de_anulacion"."situacion" = 'abierta';--> statement-breakpoint
CREATE UNIQUE INDEX "disputas_documento_nuevo_unico" ON "libro_de_compras"."disputas_de_anulacion" USING btree ("documento_nuevo_id") WHERE "libro_de_compras"."disputas_de_anulacion"."documento_nuevo_id" is not null;--> statement-breakpoint
CREATE INDEX "disputas_abiertas_por_vencer_idx" ON "libro_de_compras"."disputas_de_anulacion" USING btree ("empresa_id","periodo_limite") WHERE "libro_de_compras"."disputas_de_anulacion"."situacion" = 'abierta';--> statement-breakpoint
CREATE INDEX "disputas_documento_idx" ON "libro_de_compras"."disputas_de_anulacion" USING btree ("documento_id");--> statement-breakpoint
CREATE INDEX "disputas_archivo_idx" ON "libro_de_compras"."disputas_de_anulacion" USING btree ("archivo_de_prueba_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "libro_de_compras"."disputas_de_anulacion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);