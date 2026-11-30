CREATE TABLE "bancos"."aprobaciones_de_solicitudes" (
	"solicitud_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"aprobada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aprobaciones_de_solicitudes_pkey" PRIMARY KEY("solicitud_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "bancos"."aprobaciones_de_solicitudes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bancos"."solicitudes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer DEFAULT 0 NOT NULL,
	"tipo" text NOT NULL,
	"estado" text DEFAULT 'solicitada' NOT NULL,
	"cuenta_bancaria_id" uuid NOT NULL,
	"cuenta_destino_id" uuid,
	"chequera_id" uuid,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"beneficiario" text,
	"beneficiario_para_comparar" text GENERATED ALWAYS AS (bancos.nombre_para_comparar(beneficiario)) STORED,
	"concepto_id" uuid,
	"referencia" text,
	"observaciones" text,
	"no_negociable" boolean DEFAULT false NOT NULL,
	"para_abono_en_cuenta" boolean DEFAULT false NOT NULL,
	"aprobaciones_requeridas" smallint NOT NULL,
	"acumulado_al_solicitar" numeric(14, 2) NOT NULL,
	"resuelta_por" uuid,
	"resuelta_en" timestamp with time zone,
	"motivo" text,
	"movimiento_id" uuid,
	"transferencia_id" uuid,
	"ejecutada_en" timestamp with time zone,
	"ejecutada_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "solicitudes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "solicitudes_tipo_valido" CHECK ("bancos"."solicitudes"."tipo" in ('cheque', 'nota_de_debito', 'transferencia')),
	CONSTRAINT "solicitudes_destino_segun_tipo" CHECK (("bancos"."solicitudes"."tipo" = 'transferencia') = ("bancos"."solicitudes"."cuenta_destino_id" is not null)
        and ("bancos"."solicitudes"."cuenta_destino_id" is null or "bancos"."solicitudes"."cuenta_destino_id" <> "bancos"."solicitudes"."cuenta_bancaria_id")),
	CONSTRAINT "solicitudes_chequera_segun_tipo" CHECK (("bancos"."solicitudes"."tipo" = 'cheque') = ("bancos"."solicitudes"."chequera_id" is not null)),
	CONSTRAINT "solicitudes_beneficiario_segun_tipo" CHECK (case when "bancos"."solicitudes"."tipo" = 'transferencia' then "bancos"."solicitudes"."beneficiario" is null
        else coalesce("bancos"."solicitudes"."beneficiario" = btrim("bancos"."solicitudes"."beneficiario") and char_length("bancos"."solicitudes"."beneficiario") between 1 and 150, false) end),
	CONSTRAINT "solicitudes_concepto_segun_tipo" CHECK ("bancos"."solicitudes"."tipo" = 'transferencia' or "bancos"."solicitudes"."concepto_id" is not null),
	CONSTRAINT "solicitudes_no_negociable_solo_cheque" CHECK (not "bancos"."solicitudes"."no_negociable" or "bancos"."solicitudes"."tipo" = 'cheque'),
	CONSTRAINT "solicitudes_abono_en_cuenta_solo_cheque" CHECK (not "bancos"."solicitudes"."para_abono_en_cuenta" or "bancos"."solicitudes"."tipo" = 'cheque'),
	CONSTRAINT "solicitudes_monto_positivo" CHECK ("bancos"."solicitudes"."monto" > 0),
	CONSTRAINT "solicitudes_acumulado_incluye_el_monto" CHECK ("bancos"."solicitudes"."acumulado_al_solicitar" >= "bancos"."solicitudes"."monto"),
	CONSTRAINT "solicitudes_aprobaciones_requeridas_validas" CHECK ("bancos"."solicitudes"."aprobaciones_requeridas" between 1 and 2),
	CONSTRAINT "solicitudes_estado_valido" CHECK ("bancos"."solicitudes"."estado" in ('solicitada', 'aprobada', 'rechazada', 'cancelada')),
	CONSTRAINT "solicitudes_resolucion_de_su_estado" CHECK (("bancos"."solicitudes"."estado" = 'solicitada') = ("bancos"."solicitudes"."resuelta_por" is null and "bancos"."solicitudes"."resuelta_en" is null)
        and ("bancos"."solicitudes"."resuelta_por" is null) = ("bancos"."solicitudes"."resuelta_en" is null)),
	CONSTRAINT "solicitudes_motivo_de_su_estado" CHECK (case when "bancos"."solicitudes"."estado" in ('rechazada', 'cancelada')
        then "bancos"."solicitudes"."motivo" is not null and char_length(btrim("bancos"."solicitudes"."motivo")) between 1 and 300
        else "bancos"."solicitudes"."motivo" is null end),
	CONSTRAINT "solicitudes_resultado_de_su_estado" CHECK (("bancos"."solicitudes"."estado" = 'aprobada') = ("bancos"."solicitudes"."movimiento_id" is not null or "bancos"."solicitudes"."transferencia_id" is not null)
        and ("bancos"."solicitudes"."movimiento_id" is null or "bancos"."solicitudes"."tipo" <> 'transferencia')
        and ("bancos"."solicitudes"."transferencia_id" is null or "bancos"."solicitudes"."tipo" = 'transferencia')),
	CONSTRAINT "solicitudes_ejecutada_solo_aprobada" CHECK (("bancos"."solicitudes"."ejecutada_en" is null and "bancos"."solicitudes"."ejecutada_por" is null)
        or ("bancos"."solicitudes"."ejecutada_en" is not null and "bancos"."solicitudes"."ejecutada_por" is not null
            and "bancos"."solicitudes"."estado" = 'aprobada' and "bancos"."solicitudes"."tipo" <> 'cheque'))
);
--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bancos"."conceptos" ADD COLUMN "pide_aprobacion" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."aprobaciones_de_solicitudes" ADD CONSTRAINT "aprobaciones_de_solicitudes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."aprobaciones_de_solicitudes" ADD CONSTRAINT "aprobaciones_de_la_solicitud_de_la_empresa_fk" FOREIGN KEY ("solicitud_id","empresa_id") REFERENCES "bancos"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_cuenta_bancaria_id_cuentas_bancarias_id_fk" FOREIGN KEY ("cuenta_bancaria_id") REFERENCES "bancos"."cuentas_bancarias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_cuenta_destino_id_cuentas_bancarias_id_fk" FOREIGN KEY ("cuenta_destino_id") REFERENCES "bancos"."cuentas_bancarias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_chequera_id_chequeras_id_fk" FOREIGN KEY ("chequera_id") REFERENCES "bancos"."chequeras"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_movimiento_id_movimientos_id_fk" FOREIGN KEY ("movimiento_id") REFERENCES "bancos"."movimientos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_transferencia_id_transferencias_id_fk" FOREIGN KEY ("transferencia_id") REFERENCES "bancos"."transferencias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_concepto_de_la_empresa_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "bancos"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "solicitudes_cuenta_idx" ON "bancos"."solicitudes" USING btree ("cuenta_bancaria_id");--> statement-breakpoint
CREATE INDEX "solicitudes_destino_idx" ON "bancos"."solicitudes" USING btree ("cuenta_destino_id") WHERE "bancos"."solicitudes"."cuenta_destino_id" is not null;--> statement-breakpoint
CREATE INDEX "solicitudes_chequera_idx" ON "bancos"."solicitudes" USING btree ("chequera_id") WHERE "bancos"."solicitudes"."chequera_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "solicitudes_movimiento_unico" ON "bancos"."solicitudes" USING btree ("movimiento_id") WHERE "bancos"."solicitudes"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "solicitudes_transferencia_unica" ON "bancos"."solicitudes" USING btree ("transferencia_id") WHERE "bancos"."solicitudes"."transferencia_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "solicitudes_numero_unico" ON "bancos"."solicitudes" USING btree ("empresa_id","anio_de_numero","numero");--> statement-breakpoint
CREATE INDEX "solicitudes_pendientes_idx" ON "bancos"."solicitudes" USING btree ("empresa_id","creado_en") WHERE "bancos"."solicitudes"."estado" = 'solicitada';--> statement-breakpoint
CREATE INDEX "solicitudes_lista_idx" ON "bancos"."solicitudes" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "solicitudes_beneficiario_idx" ON "bancos"."solicitudes" USING btree ("empresa_id","beneficiario_para_comparar","fecha") WHERE "bancos"."solicitudes"."estado" = 'solicitada';--> statement-breakpoint
CREATE INDEX "solicitudes_sin_referencia_idx" ON "bancos"."solicitudes" USING btree ("empresa_id","resuelta_en") WHERE "bancos"."solicitudes"."estado" = 'aprobada' and "bancos"."solicitudes"."tipo" <> 'cheque' and "bancos"."solicitudes"."ejecutada_en" is null;--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "bancos"."aprobaciones_de_solicitudes" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa" ON "bancos"."aprobaciones_de_solicitudes" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "bancos"."solicitudes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);
--> statement-breakpoint

-- AB-1: lo existente nace sin cambio de comportamiento. Los cargos del banco y los conceptos de sistema que nunca se eligen a mano no piden aprobación (el dinero ya salió o no es una decisión de pago); los reservados por un módulo, que con el módulo apagado se eligen a mano, sí; los demás conservan el valor por omisión (true). Repetible.
UPDATE "bancos"."conceptos" SET "pide_aprobacion" = false
WHERE ("es_cargo_bancario" OR ("clave_de_sistema" IS NOT NULL AND "clave_de_sistema" NOT IN ('pago_a_proveedor', 'fondo_de_caja_chica', 'devolucion_de_fondo_de_caja_chica', 'reintegro_de_caja_chica', 'reintegro_de_caja_chica_de_activo', 'anticipo_por_liquidar', 'gasto_de_anticipo', 'gasto_de_anticipo_de_activo', 'anticipo_no_liquidado', 'devolucion_de_anticipo', 'cobro_a_cliente', 'cobro_a_cliente_de_activo', 'devolucion_a_cliente', 'cheque_rechazado'))) AND "pide_aprobacion";--> statement-breakpoint

-- AB-1: permisos de las aprobaciones (docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md §7), por rol y por usuario. «aprobar» no se reparte: es una decisión de control que se asigna a mano. Repetible: no duplica nada.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'bancos.solicitudes.ver' FROM "core"."rol_permisos" WHERE "permiso" = 'bancos.movimientos.ver'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'bancos.solicitudes.ver' FROM "core"."usuario_permisos" WHERE "permiso" = 'bancos.movimientos.ver'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'bancos.solicitudes.registrar-referencia' FROM "core"."rol_permisos"
WHERE "permiso" IN ('bancos.notas.crear', 'bancos.transferencias.crear')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'bancos.solicitudes.registrar-referencia' FROM "core"."usuario_permisos"
WHERE "permiso" IN ('bancos.notas.crear', 'bancos.transferencias.crear')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'bancos.solicitudes.exportar' FROM "core"."rol_permisos" WHERE "permiso" = 'bancos.movimientos.exportar'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'bancos.solicitudes.exportar' FROM "core"."usuario_permisos" WHERE "permiso" = 'bancos.movimientos.exportar'
ON CONFLICT DO NOTHING;
