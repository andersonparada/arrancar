CREATE TABLE "planilla"."declaraciones_de_igss" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"estado" text DEFAULT 'preparada' NOT NULL,
	"trabajadores" integer NOT NULL,
	"base" numeric(14, 2) NOT NULL,
	"laboral" numeric(14, 2) NOT NULL,
	"patronal" numeric(14, 2) NOT NULL,
	"irtra" numeric(14, 2) NOT NULL,
	"intecap" numeric(14, 2) NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"numero_de_planilla_igss" text,
	"fecha_de_presentacion" date,
	"pago_movimiento_id" uuid,
	"fecha_de_pago" date,
	"observaciones" text,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "declaraciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "declaraciones_mes_primer_dia" CHECK (extract(day from "planilla"."declaraciones_de_igss"."mes") = 1),
	CONSTRAINT "declaraciones_estado_valido" CHECK ("planilla"."declaraciones_de_igss"."estado" in ('preparada', 'presentada', 'pagada', 'anulada')),
	CONSTRAINT "declaraciones_trabajadores_positivos" CHECK ("planilla"."declaraciones_de_igss"."trabajadores" > 0),
	CONSTRAINT "declaraciones_cuotas_validas" CHECK ("planilla"."declaraciones_de_igss"."laboral" >= 0 and "planilla"."declaraciones_de_igss"."patronal" >= 0 and "planilla"."declaraciones_de_igss"."irtra" >= 0 and "planilla"."declaraciones_de_igss"."intecap" >= 0),
	CONSTRAINT "declaraciones_total_cuadra" CHECK ("planilla"."declaraciones_de_igss"."total" = "planilla"."declaraciones_de_igss"."laboral" + "planilla"."declaraciones_de_igss"."patronal" + "planilla"."declaraciones_de_igss"."irtra" + "planilla"."declaraciones_de_igss"."intecap"),
	CONSTRAINT "declaraciones_presentacion_completa" CHECK (("planilla"."declaraciones_de_igss"."numero_de_planilla_igss" is null) = ("planilla"."declaraciones_de_igss"."fecha_de_presentacion" is null)),
	CONSTRAINT "declaraciones_pago_completo" CHECK (("planilla"."declaraciones_de_igss"."pago_movimiento_id" is null) = ("planilla"."declaraciones_de_igss"."fecha_de_pago" is null)),
	CONSTRAINT "declaraciones_estado_con_sus_datos" CHECK ("planilla"."declaraciones_de_igss"."estado" = 'anulada'
        or ("planilla"."declaraciones_de_igss"."estado" = 'preparada' and "planilla"."declaraciones_de_igss"."numero_de_planilla_igss" is null and "planilla"."declaraciones_de_igss"."pago_movimiento_id" is null)
        or ("planilla"."declaraciones_de_igss"."estado" = 'presentada' and "planilla"."declaraciones_de_igss"."numero_de_planilla_igss" is not null and "planilla"."declaraciones_de_igss"."pago_movimiento_id" is null)
        or ("planilla"."declaraciones_de_igss"."estado" = 'pagada' and "planilla"."declaraciones_de_igss"."numero_de_planilla_igss" is not null and "planilla"."declaraciones_de_igss"."pago_movimiento_id" is not null)),
	CONSTRAINT "declaraciones_anulacion_completa" CHECK (("planilla"."declaraciones_de_igss"."estado" = 'anulada') = ("planilla"."declaraciones_de_igss"."fecha_de_anulacion" is not null) and ("planilla"."declaraciones_de_igss"."fecha_de_anulacion" is not null) = ("planilla"."declaraciones_de_igss"."motivo_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."pagos_de_isr_retenido" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_isr_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "pagos_de_isr_mes_primer_dia" CHECK (extract(day from "planilla"."pagos_de_isr_retenido"."mes") = 1),
	CONSTRAINT "pagos_de_isr_monto_positivo" CHECK ("planilla"."pagos_de_isr_retenido"."monto" > 0),
	CONSTRAINT "pagos_de_isr_estado_valido" CHECK ("planilla"."pagos_de_isr_retenido"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "pagos_de_isr_anulacion_completa" CHECK (("planilla"."pagos_de_isr_retenido"."estado" = 'anulado') = ("planilla"."pagos_de_isr_retenido"."fecha_de_anulacion" is not null) and ("planilla"."pagos_de_isr_retenido"."fecha_de_anulacion" is not null) = ("planilla"."pagos_de_isr_retenido"."motivo_de_anulacion" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_isr_retenido" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD CONSTRAINT "declaraciones_de_igss_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."declaraciones_de_igss" ADD CONSTRAINT "declaraciones_pago_fk" FOREIGN KEY ("pago_movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_isr_retenido" ADD CONSTRAINT "pagos_de_isr_retenido_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."pagos_de_isr_retenido" ADD CONSTRAINT "pagos_de_isr_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "declaraciones_mes_unico" ON "planilla"."declaraciones_de_igss" USING btree ("empresa_id","mes") WHERE "planilla"."declaraciones_de_igss"."estado" <> 'anulada';--> statement-breakpoint
CREATE UNIQUE INDEX "declaraciones_pago_unico" ON "planilla"."declaraciones_de_igss" USING btree ("pago_movimiento_id") WHERE "planilla"."declaraciones_de_igss"."pago_movimiento_id" is not null;--> statement-breakpoint
CREATE INDEX "declaraciones_lista_idx" ON "planilla"."declaraciones_de_igss" USING btree ("empresa_id","mes");--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_isr_mes_vigente_unico" ON "planilla"."pagos_de_isr_retenido" USING btree ("empresa_id","mes") WHERE "planilla"."pagos_de_isr_retenido"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_de_isr_movimiento_unico" ON "planilla"."pagos_de_isr_retenido" USING btree ("movimiento_id");--> statement-breakpoint
CREATE INDEX "pagos_de_isr_lista_idx" ON "planilla"."pagos_de_isr_retenido" USING btree ("empresa_id","mes");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."declaraciones_de_igss" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."pagos_de_isr_retenido" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);