CREATE TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"inverso_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"causa_de_descarte" text,
	"proveedor_id" uuid,
	"naturaleza" text,
	"documento_id" uuid,
	"fecha" date NOT NULL,
	"medio_de_pago" text,
	"movimiento_de_pago_id" uuid,
	"modulo_del_pago" text,
	"documento_del_pago_id" uuid,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"deshecha_en" timestamp with time zone,
	"deshecha_por" uuid,
	"motivo_de_deshacer" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cheques_anulados_documento_unico" UNIQUE("documento_id"),
	CONSTRAINT "cheques_anulados_decision_valida" CHECK ("cuentas_por_pagar"."cheques_de_apertura_anulados"."decision" in ('reconocida', 'descartada')),
	CONSTRAINT "cheques_anulados_causa_de_su_decision" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."decision" = 'descartada') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" is null or "cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" in ('ya_pagada', 'pagada_antes_del_corte', 'no_se_debe', 'prescrita'))),
	CONSTRAINT "cheques_anulados_proveedor_de_su_deuda" CHECK (not ("cuentas_por_pagar"."cheques_de_apertura_anulados"."decision" = 'reconocida' or "cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" = 'pagada_antes_del_corte') or "cuentas_por_pagar"."cheques_de_apertura_anulados"."proveedor_id" is not null),
	CONSTRAINT "cheques_anulados_naturaleza_de_su_deuda" CHECK ((("cuentas_por_pagar"."cheques_de_apertura_anulados"."decision" = 'reconocida' or "cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" = 'pagada_antes_del_corte')) = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."naturaleza" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."naturaleza" is null or "cuentas_por_pagar"."cheques_de_apertura_anulados"."naturaleza" in ('proveedor', 'acreedor_vario', 'remuneracion', 'socio'))),
	CONSTRAINT "cheques_anulados_cargo_de_su_decision" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."decision" = 'reconocida') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."documento_id" is not null)),
	CONSTRAINT "cheques_anulados_motivo_valido" CHECK (char_length("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo") between 1 and 500 and "cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo" = btrim("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo")),
	CONSTRAINT "cheques_anulados_medio_de_su_causa" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."causa_de_descarte" = 'ya_pagada') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."medio_de_pago" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."medio_de_pago" is null or "cuentas_por_pagar"."cheques_de_apertura_anulados"."medio_de_pago" in ('cuenta_bancaria', 'efectivo'))),
	CONSTRAINT "cheques_anulados_movimiento_del_pago" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."medio_de_pago" = 'cuenta_bancaria') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."movimiento_de_pago_id" is not null) and "cuentas_por_pagar"."cheques_de_apertura_anulados"."movimiento_de_pago_id" is distinct from "cuentas_por_pagar"."cheques_de_apertura_anulados"."movimiento_id"),
	CONSTRAINT "cheques_anulados_documento_del_pago" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."medio_de_pago" = 'efectivo') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago" is null) = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."documento_del_pago_id" is null)),
	CONSTRAINT "cheques_anulados_modulo_del_pago_valido" CHECK ("cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago" is null or (char_length("cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago") between 1 and 60 and "cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago" = btrim("cuentas_por_pagar"."cheques_de_apertura_anulados"."modulo_del_pago"))),
	CONSTRAINT "cheques_anulados_estado_valido" CHECK ("cuentas_por_pagar"."cheques_de_apertura_anulados"."estado" in ('vigente', 'deshecha')),
	CONSTRAINT "cheques_anulados_deshecha_completa" CHECK (("cuentas_por_pagar"."cheques_de_apertura_anulados"."estado" = 'deshecha') = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."deshecha_en" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."deshecha_en" is not null) = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."deshecha_por" is not null) and ("cuentas_por_pagar"."cheques_de_apertura_anulados"."deshecha_por" is not null) = ("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo_de_deshacer" is not null)),
	CONSTRAINT "cheques_anulados_motivo_de_deshacer_valido" CHECK ("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo_de_deshacer" is null or (char_length("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo_de_deshacer") between 1 and 500 and "cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo_de_deshacer" = btrim("cuentas_por_pagar"."cheques_de_apertura_anulados"."motivo_de_deshacer")))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" DROP CONSTRAINT "documentos_nota_con_factura";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" DROP CONSTRAINT "documentos_origen_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" DROP CONSTRAINT "documentos_saldo_inicial_completado";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" DROP CONSTRAINT "documentos_numero_de_compra_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_de_apertura_anulados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_anulados_movimiento_fk" FOREIGN KEY ("movimiento_id") REFERENCES "bancos"."movimientos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_anulados_inverso_fk" FOREIGN KEY ("inverso_id") REFERENCES "bancos"."movimientos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_anulados_pago_fk" FOREIGN KEY ("movimiento_de_pago_id") REFERENCES "bancos"."movimientos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_anulados_proveedor_fk" FOREIGN KEY ("proveedor_id") REFERENCES "terceros"."proveedores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."cheques_de_apertura_anulados" ADD CONSTRAINT "cheques_anulados_documento_fk" FOREIGN KEY ("documento_id","empresa_id","proveedor_id") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cheques_anulados_vigente_unico" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("movimiento_id") WHERE "cuentas_por_pagar"."cheques_de_apertura_anulados"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "cheques_anulados_pago_vigente_unico" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("movimiento_de_pago_id") WHERE "cuentas_por_pagar"."cheques_de_apertura_anulados"."estado" = 'vigente' and "cuentas_por_pagar"."cheques_de_apertura_anulados"."movimiento_de_pago_id" is not null;--> statement-breakpoint
CREATE INDEX "cheques_anulados_movimiento_idx" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("movimiento_id");--> statement-breakpoint
CREATE INDEX "cheques_anulados_inverso_idx" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("inverso_id");--> statement-breakpoint
CREATE INDEX "cheques_anulados_lista_idx" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "cheques_anulados_proveedor_idx" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" USING btree ("proveedor_id") WHERE "cuentas_por_pagar"."cheques_de_apertura_anulados"."proveedor_id" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_cheque_anulado_sin_retenciones" CHECK ("cuentas_por_pagar"."documentos"."origen" <> 'cheque_de_apertura_anulado' or "cuentas_por_pagar"."documentos"."retenciones" = 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_cheque_anulado_es_cargo" CHECK ("cuentas_por_pagar"."documentos"."origen" <> 'cheque_de_apertura_anulado' or "cuentas_por_pagar"."documentos"."tipo" <> 'nota_de_credito');--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_nota_con_factura" CHECK ("cuentas_por_pagar"."documentos"."origen" <> 'libro_de_compras' or ("cuentas_por_pagar"."documentos"."tipo" not in ('nota_de_credito', 'nota_de_debito') and "cuentas_por_pagar"."documentos"."documento_afectado_id" is null) or ("cuentas_por_pagar"."documentos"."tipo" in ('nota_de_credito', 'nota_de_debito') and ("cuentas_por_pagar"."documentos"."documento_afectado_id" is not null or "cuentas_por_pagar"."documentos"."factura_del_sistema_anterior")));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_origen_valido" CHECK ("cuentas_por_pagar"."documentos"."origen" in ('libro_de_compras', 'saldo_inicial', 'cheque_de_apertura_anulado'));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_saldo_inicial_completado" CHECK ("cuentas_por_pagar"."documentos"."origen" = 'libro_de_compras' or "cuentas_por_pagar"."documentos"."estado" in ('registrado', 'autorizado') or ("cuentas_por_pagar"."documentos"."origen" = 'cheque_de_apertura_anulado' and "cuentas_por_pagar"."documentos"."estado" = 'anulado'));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_numero_de_compra_valido" CHECK (("cuentas_por_pagar"."documentos"."origen" = 'cheque_de_apertura_anulado' and char_length("cuentas_por_pagar"."documentos"."numero") between 1 and 50 and "cuentas_por_pagar"."documentos"."numero" = btrim("cuentas_por_pagar"."documentos"."numero")) or (char_length(btrim("cuentas_por_pagar"."documentos"."numero")) between 1 and 40 and btrim("cuentas_por_pagar"."documentos"."numero") = upper(btrim("cuentas_por_pagar"."documentos"."numero")) and btrim("cuentas_por_pagar"."documentos"."numero") !~ '\s'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_pagar"."cheques_de_apertura_anulados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);
--> statement-breakpoint
-- AP-4a: la bandeja de cheques de apertura anulados; ver lo reciben, por rol y por usuario, quienes ya veían documentos, y decidir quienes ya podían aplicar a la cuenta de apertura.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'cuentas-por-pagar.cheques-de-apertura-anulados.ver' FROM "core"."rol_permisos" WHERE "permiso" = 'cuentas-por-pagar.documentos.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'cuentas-por-pagar.cheques-de-apertura-anulados.ver' FROM "core"."usuario_permisos" WHERE "permiso" = 'cuentas-por-pagar.documentos.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'cuentas-por-pagar.cheques-de-apertura-anulados.decidir' FROM "core"."rol_permisos" WHERE "permiso" = 'cuentas-por-pagar.pagos.aplicar-a-apertura'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'cuentas-por-pagar.cheques-de-apertura-anulados.decidir' FROM "core"."usuario_permisos" WHERE "permiso" = 'cuentas-por-pagar.pagos.aplicar-a-apertura'
ON CONFLICT DO NOTHING;
