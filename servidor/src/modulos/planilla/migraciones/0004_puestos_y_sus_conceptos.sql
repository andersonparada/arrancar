CREATE TABLE "planilla"."conceptos_de_puesto" (
	"empresa_id" uuid NOT NULL,
	"puesto_id" uuid NOT NULL,
	"concepto_id" uuid NOT NULL,
	"valor" numeric(14, 4),
	"cantidad" numeric(10, 2),
	CONSTRAINT "conceptos_de_puesto_pk" PRIMARY KEY("puesto_id","concepto_id"),
	CONSTRAINT "conceptos_de_puesto_valor_valido" CHECK ("planilla"."conceptos_de_puesto"."valor" is null or "planilla"."conceptos_de_puesto"."valor" >= 0),
	CONSTRAINT "conceptos_de_puesto_cantidad_valida" CHECK ("planilla"."conceptos_de_puesto"."cantidad" is null or "planilla"."conceptos_de_puesto"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_puesto" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."puestos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"departamento_id" uuid,
	"actividad" text NOT NULL,
	"tipo_de_pago" text NOT NULL,
	"periodicidad" text NOT NULL,
	"salario_base" numeric(14, 2),
	"unidad_del_salario" text,
	"jornada" text NOT NULL,
	"horas_semanales" numeric(4, 1),
	"destino_del_costo" text DEFAULT 'administracion' NOT NULL,
	"clase_de_trabajo" text NOT NULL,
	"tipo_de_contrato" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "puestos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "puestos_nombre_valido" CHECK (char_length(trim("planilla"."puestos"."nombre")) between 1 and 80),
	CONSTRAINT "puestos_descripcion_valida" CHECK ("planilla"."puestos"."descripcion" is null or char_length("planilla"."puestos"."descripcion") between 1 and 300),
	CONSTRAINT "puestos_actividad_valida" CHECK ("planilla"."puestos"."actividad" in ('agricola', 'no_agricola', 'exportadora_maquila')),
	CONSTRAINT "puestos_tipo_de_pago_valido" CHECK ("planilla"."puestos"."tipo_de_pago" in ('sueldo', 'jornal', 'destajo', 'mixto')),
	CONSTRAINT "puestos_periodicidad_valida" CHECK ("planilla"."puestos"."periodicidad" in ('mensual', 'quincenal', 'catorcenal', 'semanal')),
	CONSTRAINT "puestos_jornada_valida" CHECK ("planilla"."puestos"."jornada" in ('diurna', 'mixta', 'nocturna', 'parcial')),
	CONSTRAINT "puestos_destino_valido" CHECK ("planilla"."puestos"."destino_del_costo" in ('administracion', 'ventas', 'produccion')),
	CONSTRAINT "puestos_clase_valida" CHECK ("planilla"."puestos"."clase_de_trabajo" in ('manual', 'intelectual', 'domestico')),
	CONSTRAINT "puestos_contrato_valido" CHECK ("planilla"."puestos"."tipo_de_contrato" in ('indefinido', 'plazo_fijo', 'obra_determinada')),
	CONSTRAINT "puestos_salario_positivo" CHECK ("planilla"."puestos"."salario_base" is null or "planilla"."puestos"."salario_base" > 0),
	CONSTRAINT "puestos_salario_con_unidad" CHECK (("planilla"."puestos"."salario_base" is null) = ("planilla"."puestos"."unidad_del_salario" is null)),
	CONSTRAINT "puestos_unidad_valida" CHECK ("planilla"."puestos"."unidad_del_salario" is null or "planilla"."puestos"."unidad_del_salario" in ('mes', 'quincena', 'semana', 'dia', 'hora')),
	CONSTRAINT "puestos_unidad_por_tipo_de_pago" CHECK ("planilla"."puestos"."unidad_del_salario" is null or ("planilla"."puestos"."tipo_de_pago" = 'mixto') or ("planilla"."puestos"."tipo_de_pago" = 'sueldo' and "planilla"."puestos"."unidad_del_salario" in ('mes', 'quincena', 'semana')) or ("planilla"."puestos"."tipo_de_pago" = 'jornal' and "planilla"."puestos"."unidad_del_salario" in ('dia', 'hora'))),
	CONSTRAINT "puestos_destajo_sin_salario" CHECK ("planilla"."puestos"."tipo_de_pago" <> 'destajo' or "planilla"."puestos"."salario_base" is null),
	CONSTRAINT "puestos_horas_de_la_jornada_parcial" CHECK (("planilla"."puestos"."jornada" = 'parcial') = ("planilla"."puestos"."horas_semanales" is not null) and ("planilla"."puestos"."horas_semanales" is null or ("planilla"."puestos"."horas_semanales" > 0 and "planilla"."puestos"."horas_semanales" < 48)))
);
--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_puesto" ADD CONSTRAINT "conceptos_de_puesto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_puesto" ADD CONSTRAINT "conceptos_de_puesto_puesto_fk" FOREIGN KEY ("puesto_id","empresa_id") REFERENCES "planilla"."puestos"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_puesto" ADD CONSTRAINT "conceptos_de_puesto_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD CONSTRAINT "puestos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD CONSTRAINT "puestos_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conceptos_de_puesto_concepto_idx" ON "planilla"."conceptos_de_puesto" USING btree ("concepto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "puestos_nombre_unico" ON "planilla"."puestos" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "puestos_activo_idx" ON "planilla"."puestos" USING btree ("empresa_id","activo");--> statement-breakpoint
CREATE INDEX "puestos_departamento_idx" ON "planilla"."puestos" USING btree ("departamento_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."conceptos_de_puesto" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."puestos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);