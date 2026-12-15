CREATE TABLE "planilla"."pagos_de_recibos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"pago_id" uuid NOT NULL,
	"recibo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"entregado_en" timestamp with time zone,
	"entregado_por" uuid,
	"constancia" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_recibos_monto_positivo" CHECK ("planilla"."pagos_de_recibos"."monto" > 0),
	CONSTRAINT "pagos_de_recibos_constancia_valida" CHECK ("planilla"."pagos_de_recibos"."constancia" is null or "planilla"."pagos_de_recibos"."constancia" in ('firma', 'huella')),
	CONSTRAINT "pagos_de_recibos_entrega_completa" CHECK (("planilla"."pagos_de_recibos"."entregado_en" is null) = ("planilla"."pagos_de_recibos"."constancia" is null) and ("planilla"."pagos_de_recibos"."entregado_en" is null) = ("planilla"."pagos_de_recibos"."entregado_por" is null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_recibos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."pagos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio" smallint NOT NULL,
	"forma" text NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"movimiento_id" uuid,
	"retiro_id" uuid,
	"pagador" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "pagos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "pagos_numero_positivo" CHECK ("planilla"."pagos"."numero" > 0),
	CONSTRAINT "pagos_forma_valida" CHECK ("planilla"."pagos"."forma" in ('transferencia', 'cheque', 'efectivo', 'efectivo_sin_banco')),
	CONSTRAINT "pagos_monto_positivo" CHECK ("planilla"."pagos"."monto" > 0),
	CONSTRAINT "pagos_forma_con_su_origen" CHECK (("planilla"."pagos"."forma" in ('transferencia', 'cheque') and "planilla"."pagos"."movimiento_id" is not null and "planilla"."pagos"."retiro_id" is null and "planilla"."pagos"."pagador" is null)
        or ("planilla"."pagos"."forma" = 'efectivo' and "planilla"."pagos"."retiro_id" is not null and "planilla"."pagos"."movimiento_id" is null and "planilla"."pagos"."pagador" is null)
        or ("planilla"."pagos"."forma" = 'efectivo_sin_banco' and "planilla"."pagos"."pagador" is not null and "planilla"."pagos"."movimiento_id" is null and "planilla"."pagos"."retiro_id" is null)),
	CONSTRAINT "pagos_pagador_valido" CHECK ("planilla"."pagos"."pagador" is null or char_length("planilla"."pagos"."pagador") between 3 and 150),
	CONSTRAINT "pagos_estado_valido" CHECK ("planilla"."pagos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "pagos_anulacion_completa" CHECK (("planilla"."pagos"."estado" = 'anulado') = ("planilla"."pagos"."fecha_de_anulacion" is not null) and ("planilla"."pagos"."fecha_de_anulacion" is not null) = ("planilla"."pagos"."motivo_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."retiros_de_efectivo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio" smallint NOT NULL,
	"forma" text NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"custodio" text NOT NULL,
	"custodio_usuario_id" uuid,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"sobrante" numeric(14, 2) DEFAULT '0' NOT NULL,
	"faltante" numeric(14, 2) DEFAULT '0' NOT NULL,
	"motivo_de_faltante" text,
	"movimiento_de_deposito_id" uuid,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "retiros_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "retiros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "retiros_numero_positivo" CHECK ("planilla"."retiros_de_efectivo"."numero" > 0),
	CONSTRAINT "retiros_forma_valida" CHECK ("planilla"."retiros_de_efectivo"."forma" in ('cheque', 'nota_de_debito')),
	CONSTRAINT "retiros_monto_positivo" CHECK ("planilla"."retiros_de_efectivo"."monto" > 0),
	CONSTRAINT "retiros_custodio_valido" CHECK (char_length("planilla"."retiros_de_efectivo"."custodio") between 3 and 150),
	CONSTRAINT "retiros_estado_valido" CHECK ("planilla"."retiros_de_efectivo"."estado" in ('abierto', 'liquidado', 'anulado')),
	CONSTRAINT "retiros_liquidacion_valida" CHECK ("planilla"."retiros_de_efectivo"."sobrante" >= 0 and "planilla"."retiros_de_efectivo"."faltante" >= 0 and "planilla"."retiros_de_efectivo"."sobrante" + "planilla"."retiros_de_efectivo"."faltante" <= "planilla"."retiros_de_efectivo"."monto"),
	CONSTRAINT "retiros_abierto_sin_liquidar" CHECK ("planilla"."retiros_de_efectivo"."estado" = 'liquidado' or ("planilla"."retiros_de_efectivo"."sobrante" = 0 and "planilla"."retiros_de_efectivo"."faltante" = 0)),
	CONSTRAINT "retiros_deposito_con_sobrante" CHECK (("planilla"."retiros_de_efectivo"."sobrante" > 0) = ("planilla"."retiros_de_efectivo"."movimiento_de_deposito_id" is not null)),
	CONSTRAINT "retiros_motivo_con_faltante" CHECK (("planilla"."retiros_de_efectivo"."faltante" > 0) = ("planilla"."retiros_de_efectivo"."motivo_de_faltante" is not null)),
	CONSTRAINT "retiros_anulacion_completa" CHECK (("planilla"."retiros_de_efectivo"."estado" = 'anulado') = ("planilla"."retiros_de_efectivo"."fecha_de_anulacion" is not null) and ("planilla"."retiros_de_efectivo"."fecha_de_anulacion" is not null) = ("planilla"."retiros_de_efectivo"."motivo_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_recibos" ADD CONSTRAINT "pagos_de_recibos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_recibos" ADD CONSTRAINT "pagos_de_recibos_entregado_por_usuarios_id_fk" FOREIGN KEY ("entregado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_recibos" ADD CONSTRAINT "pagos_de_recibos_pago_fk" FOREIGN KEY ("pago_id","empresa_id") REFERENCES "planilla"."pagos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_recibos" ADD CONSTRAINT "pagos_de_recibos_recibo_fk" FOREIGN KEY ("recibo_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."recibos"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos" ADD CONSTRAINT "pagos_retiro_fk" FOREIGN KEY ("retiro_id","empresa_id") REFERENCES "planilla"."retiros_de_efectivo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_de_efectivo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_de_efectivo_custodio_usuario_id_usuarios_id_fk" FOREIGN KEY ("custodio_usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."retiros_de_efectivo" ADD CONSTRAINT "retiros_deposito_fk" FOREIGN KEY ("movimiento_de_deposito_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_recibos_vigente_unico" ON "planilla"."pagos_de_recibos" USING btree ("recibo_id") WHERE "planilla"."pagos_de_recibos"."vigente";--> statement-breakpoint
CREATE INDEX "pagos_de_recibos_pago_idx" ON "planilla"."pagos_de_recibos" USING btree ("pago_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_movimiento_unico" ON "planilla"."pagos" USING btree ("movimiento_id") WHERE "planilla"."pagos"."movimiento_id" is not null;--> statement-breakpoint
CREATE INDEX "pagos_retiro_idx" ON "planilla"."pagos" USING btree ("retiro_id") WHERE "planilla"."pagos"."retiro_id" is not null;--> statement-breakpoint
CREATE INDEX "pagos_lista_idx" ON "planilla"."pagos" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "retiros_movimiento_unico" ON "planilla"."retiros_de_efectivo" USING btree ("movimiento_id");--> statement-breakpoint
CREATE UNIQUE INDEX "retiros_deposito_unico" ON "planilla"."retiros_de_efectivo" USING btree ("movimiento_de_deposito_id") WHERE "planilla"."retiros_de_efectivo"."movimiento_de_deposito_id" is not null;--> statement-breakpoint
CREATE INDEX "retiros_lista_idx" ON "planilla"."retiros_de_efectivo" USING btree ("empresa_id","estado","fecha");--> statement-breakpoint
CREATE INDEX "retiros_custodio_idx" ON "planilla"."retiros_de_efectivo" USING btree ("custodio_usuario_id") WHERE "planilla"."retiros_de_efectivo"."custodio_usuario_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."pagos_de_recibos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."pagos_de_recibos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."pagos_de_recibos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."pagos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."retiros_de_efectivo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);