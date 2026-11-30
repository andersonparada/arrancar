CREATE TABLE "bancos"."cortes_de_tarjeta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_bancaria_id" uuid NOT NULL,
	"fecha_de_corte" date NOT NULL,
	"fecha_limite_de_pago" date NOT NULL,
	"saldo_al_corte" numeric(14, 2) NOT NULL,
	"pago_minimo" numeric(14, 2),
	"pago_de_contado" numeric(14, 2),
	"archivo_id" uuid,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cortes_de_tarjeta_cuenta_fecha_unico" UNIQUE("cuenta_bancaria_id","fecha_de_corte"),
	CONSTRAINT "cortes_de_tarjeta_archivo_unico" UNIQUE("archivo_id"),
	CONSTRAINT "cortes_de_tarjeta_limite_desde_el_corte" CHECK ("bancos"."cortes_de_tarjeta"."fecha_limite_de_pago" >= "bancos"."cortes_de_tarjeta"."fecha_de_corte"),
	CONSTRAINT "cortes_de_tarjeta_pago_minimo_valido" CHECK ("bancos"."cortes_de_tarjeta"."pago_minimo" is null or "bancos"."cortes_de_tarjeta"."pago_minimo" >= 0),
	CONSTRAINT "cortes_de_tarjeta_pago_de_contado_valido" CHECK ("bancos"."cortes_de_tarjeta"."pago_de_contado" is null or "bancos"."cortes_de_tarjeta"."pago_de_contado" >= 0),
	CONSTRAINT "cortes_de_tarjeta_observaciones_validas" CHECK ("bancos"."cortes_de_tarjeta"."observaciones" is null or char_length("bancos"."cortes_de_tarjeta"."observaciones") between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "bancos"."cortes_de_tarjeta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bancos"."cuotas_de_tarjeta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"numero" smallint NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"conciliacion_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cuotas_de_tarjeta_numero_unico" UNIQUE("movimiento_id","numero"),
	CONSTRAINT "cuotas_de_tarjeta_numero_valido" CHECK ("bancos"."cuotas_de_tarjeta"."numero" between 1 and 60),
	CONSTRAINT "cuotas_de_tarjeta_monto_positivo" CHECK ("bancos"."cuotas_de_tarjeta"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "bancos"."cuotas_de_tarjeta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" DROP CONSTRAINT "movimientos_parte_de_apertura_valida";--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" DROP CONSTRAINT "movimientos_tipo_de_la_parte";--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ADD COLUMN "hasta" date;--> statement-breakpoint
-- TC-1: el período de cada conciliación existente termina el último día de su mes; luego la columna es obligatoria.
UPDATE "bancos"."conciliaciones" SET "hasta" = (make_date("anio", "mes", 1) + interval '1 month' - interval '1 day')::date WHERE "hasta" IS NULL;--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ALTER COLUMN "hasta" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ADD COLUMN "corte_id" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ADD COLUMN "foto_total_cuotas_por_facturar" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "limite_de_credito" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "dia_de_corte" smallint;--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "dias_para_pagar" smallint;--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "ultimos_4" char(4);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "tarjeta_principal_id" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD COLUMN "concepto_id" uuid;--> statement-breakpoint
-- La llave compuesta de los cortes necesita su única antes de nacer.
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_id_empresa_unico" UNIQUE("id","empresa_id");--> statement-breakpoint
ALTER TABLE "bancos"."cortes_de_tarjeta" ADD CONSTRAINT "cortes_de_tarjeta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cortes_de_tarjeta" ADD CONSTRAINT "cortes_de_tarjeta_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cortes_de_tarjeta" ADD CONSTRAINT "cortes_de_tarjeta_cuenta_de_la_empresa_fk" FOREIGN KEY ("cuenta_bancaria_id","empresa_id") REFERENCES "bancos"."cuentas_bancarias"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cuotas_de_tarjeta" ADD CONSTRAINT "cuotas_de_tarjeta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cuotas_de_tarjeta" ADD CONSTRAINT "cuotas_de_tarjeta_conciliacion_id_conciliaciones_id_fk" FOREIGN KEY ("conciliacion_id") REFERENCES "bancos"."conciliaciones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cuotas_de_tarjeta" ADD CONSTRAINT "cuotas_de_tarjeta_movimiento_de_la_empresa_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cuotas_de_tarjeta_conciliacion_idx" ON "bancos"."cuotas_de_tarjeta" USING btree ("conciliacion_id");--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ADD CONSTRAINT "conciliaciones_corte_id_cortes_de_tarjeta_id_fk" FOREIGN KEY ("corte_id") REFERENCES "bancos"."cortes_de_tarjeta"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_tarjeta_principal_id_cuentas_bancarias_id_fk" FOREIGN KEY ("tarjeta_principal_id") REFERENCES "bancos"."cuentas_bancarias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD CONSTRAINT "transferencias_concepto_de_la_empresa_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "bancos"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conciliaciones_cuenta_hasta_idx" ON "bancos"."conciliaciones" USING btree ("cuenta_bancaria_id","hasta");--> statement-breakpoint
CREATE INDEX "cuentas_bancarias_tarjeta_principal_idx" ON "bancos"."cuentas_bancarias" USING btree ("tarjeta_principal_id") WHERE "bancos"."cuentas_bancarias"."tarjeta_principal_id" is not null;--> statement-breakpoint
ALTER TABLE "bancos"."conciliaciones" ADD CONSTRAINT "conciliaciones_corte_unico" UNIQUE("corte_id");--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_tipo_valido" CHECK ("bancos"."cuentas_bancarias"."tipo" in ('monetaria', 'ahorro', 'tarjeta_de_credito'));--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_limite_positivo" CHECK ("bancos"."cuentas_bancarias"."limite_de_credito" is null or "bancos"."cuentas_bancarias"."limite_de_credito" > 0);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_dia_de_corte_valido" CHECK ("bancos"."cuentas_bancarias"."dia_de_corte" is null or "bancos"."cuentas_bancarias"."dia_de_corte" between 1 and 31);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_dias_para_pagar_validos" CHECK ("bancos"."cuentas_bancarias"."dias_para_pagar" is null or "bancos"."cuentas_bancarias"."dias_para_pagar" between 1 and 60);--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_ultimos_4_validos" CHECK ("bancos"."cuentas_bancarias"."ultimos_4" is null or "bancos"."cuentas_bancarias"."ultimos_4" ~ '^[0-9]{4}$');--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_principal_distinta" CHECK ("bancos"."cuentas_bancarias"."tarjeta_principal_id" is null or "bancos"."cuentas_bancarias"."tarjeta_principal_id" <> "bancos"."cuentas_bancarias"."id");--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_datos_de_tarjeta" CHECK (("bancos"."cuentas_bancarias"."tipo" = 'tarjeta_de_credito' or ("bancos"."cuentas_bancarias"."limite_de_credito" is null and "bancos"."cuentas_bancarias"."dia_de_corte" is null
          and "bancos"."cuentas_bancarias"."dias_para_pagar" is null and "bancos"."cuentas_bancarias"."ultimos_4" is null and "bancos"."cuentas_bancarias"."tarjeta_principal_id" is null))
          and ("bancos"."cuentas_bancarias"."tipo" <> 'tarjeta_de_credito' or "bancos"."cuentas_bancarias"."ultimos_4" is not null));--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_parte_de_apertura_valida" CHECK ("bancos"."movimientos"."parte_de_apertura" is null or "bancos"."movimientos"."parte_de_apertura" in ('saldo_del_banco', 'cheque_en_circulacion', 'deposito_en_transito', 'debito_en_transito', 'error_del_banco', 'saldo_global', 'cheque_posfechado', 'compra_en_cuotas'));--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_tipo_de_la_parte" CHECK ("bancos"."movimientos"."parte_de_apertura" is null
        or ("bancos"."movimientos"."parte_de_apertura" in ('saldo_del_banco', 'saldo_global', 'error_del_banco') and "bancos"."movimientos"."tipo" in ('credito', 'debito'))
        or ("bancos"."movimientos"."parte_de_apertura" in ('cheque_en_circulacion', 'cheque_posfechado') and "bancos"."movimientos"."tipo" = 'cheque')
        or ("bancos"."movimientos"."parte_de_apertura" = 'deposito_en_transito' and "bancos"."movimientos"."tipo" = 'credito')
        or ("bancos"."movimientos"."parte_de_apertura" in ('debito_en_transito', 'compra_en_cuotas') and "bancos"."movimientos"."tipo" = 'debito'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "bancos"."cortes_de_tarjeta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "bancos"."cuotas_de_tarjeta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);
--> statement-breakpoint

-- TC-1: tres conceptos de sistema nuevos (mismos que `dominio/conceptos-iniciales.ts`; si cambia uno, cambiar el otro), solo en las empresas que ya tienen catálogo (las demás lo reciben completo al abrir Conceptos). Si la empresa ya tiene un concepto sin clave con ese nombre, se le pone la clave; si no, se inserta; nunca se duplica ni se pisa. Ninguno pide aprobación. Repetible.
UPDATE "bancos"."conceptos" c
SET "clave_de_sistema" = s."clave"
FROM (VALUES
    ('pago_de_tarjeta_de_credito', 'Pago de tarjetas de crédito'),
    ('adelanto_de_tarjeta_de_credito', 'Adelantos de efectivo de tarjetas'),
    ('consumo_por_documentar', 'Consumos de tarjeta por documentar')
) AS s("clave", "nombre")
WHERE c."clave_de_sistema" IS NULL
  AND lower(c."nombre") = lower(s."nombre")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" x WHERE x."empresa_id" = c."empresa_id" AND x."clave_de_sistema" = s."clave"
  );--> statement-breakpoint
INSERT INTO "bancos"."conceptos"
  ("empresa_id", "clave_de_sistema", "nombre", "aplica_a", "actividad_de_flujo", "grupo_de_flujo",
   "es_cargo_bancario", "pide_datos_de_intereses", "admite_factura", "pide_aprobacion", "activo")
SELECT e."id", s."clave", s."nombre", s."aplica_a", s."actividad", s."grupo", false, false, false, false, true
FROM "core"."empresas" e
CROSS JOIN (VALUES
    ('pago_de_tarjeta_de_credito', 'Pago de tarjetas de crédito', 'ambos', 'operacion', 'Pagos de tarjetas de crédito'),
    ('adelanto_de_tarjeta_de_credito', 'Adelantos de efectivo de tarjetas', 'ambos', 'financiamiento', 'Adelantos de tarjetas de crédito'),
    ('consumo_por_documentar', 'Consumos de tarjeta por documentar', 'debito', 'ninguna', NULL)
) AS s("clave", "nombre", "aplica_a", "actividad", "grupo")
WHERE EXISTS (SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id" AND c."clave_de_sistema" = s."clave"
  )
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- TC-1: permisos del reporte «Consumos de tarjeta por documentar» (§7), por rol y por usuario. Repetible: no duplica nada.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'bancos.consumos-por-documentar.ver' FROM "core"."rol_permisos" WHERE "permiso" = 'bancos.movimientos.ver'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'bancos.consumos-por-documentar.ver' FROM "core"."usuario_permisos" WHERE "permiso" = 'bancos.movimientos.ver'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'bancos.consumos-por-documentar.exportar' FROM "core"."rol_permisos" WHERE "permiso" = 'bancos.movimientos.exportar'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'bancos.consumos-por-documentar.exportar' FROM "core"."usuario_permisos" WHERE "permiso" = 'bancos.movimientos.exportar'
ON CONFLICT DO NOTHING;
