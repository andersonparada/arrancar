CREATE TABLE "planilla"."accesos_a_grupos_de_pago" (
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "accesos_a_grupos_de_pago_empresa_id_usuario_id_grupo_de_pago_id_pk" PRIMARY KEY("empresa_id","usuario_id","grupo_de_pago_id")
);
--> statement-breakpoint
ALTER TABLE "planilla"."accesos_a_grupos_de_pago" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."conceptos_de_condicion" (
	"empresa_id" uuid NOT NULL,
	"condicion_id" uuid NOT NULL,
	"concepto_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"valor" numeric(14, 4),
	"cantidad" numeric(10, 2),
	"consentimiento_en" date,
	"del_puesto" boolean DEFAULT false NOT NULL,
	CONSTRAINT "conceptos_de_condicion_pk" PRIMARY KEY("condicion_id","concepto_id"),
	CONSTRAINT "conceptos_de_condicion_valor_valido" CHECK ("planilla"."conceptos_de_condicion"."valor" is null or "planilla"."conceptos_de_condicion"."valor" >= 0),
	CONSTRAINT "conceptos_de_condicion_cantidad_valida" CHECK ("planilla"."conceptos_de_condicion"."cantidad" is null or "planilla"."conceptos_de_condicion"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_condicion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."condiciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"relacion_id" uuid NOT NULL,
	"vigente_desde" date NOT NULL,
	"vigente_hasta" date,
	"grupo_de_pago_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"departamento_id" uuid,
	"puesto_id" uuid NOT NULL,
	"nombre_del_puesto" text NOT NULL,
	"ajustada" boolean DEFAULT false NOT NULL,
	"actividad" text NOT NULL,
	"jornada" text NOT NULL,
	"horas_semanales" numeric(4, 1),
	"tipo_de_pago" text NOT NULL,
	"clase_de_trabajo" text NOT NULL,
	"salario_base" numeric(14, 2),
	"unidad_del_salario" text,
	"destino_del_costo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "condiciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "condiciones_alcance_unico" UNIQUE("id","localidad_id","grupo_de_pago_id","empresa_id"),
	CONSTRAINT "condiciones_vigencia_valida" CHECK ("planilla"."condiciones"."vigente_hasta" is null or "planilla"."condiciones"."vigente_hasta" >= "planilla"."condiciones"."vigente_desde"),
	CONSTRAINT "condiciones_puesto_nombre_valido" CHECK (char_length(trim("planilla"."condiciones"."nombre_del_puesto")) between 1 and 80),
	CONSTRAINT "condiciones_actividad_valida" CHECK ("planilla"."condiciones"."actividad" in ('agricola', 'no_agricola', 'exportadora_maquila')),
	CONSTRAINT "condiciones_jornada_valida" CHECK ("planilla"."condiciones"."jornada" in ('diurna', 'mixta', 'nocturna', 'parcial')),
	CONSTRAINT "condiciones_tipo_de_pago_valido" CHECK ("planilla"."condiciones"."tipo_de_pago" in ('sueldo', 'jornal', 'destajo', 'mixto')),
	CONSTRAINT "condiciones_clase_valida" CHECK ("planilla"."condiciones"."clase_de_trabajo" in ('manual', 'intelectual', 'domestico')),
	CONSTRAINT "condiciones_destino_valido" CHECK ("planilla"."condiciones"."destino_del_costo" in ('administracion', 'ventas', 'produccion')),
	CONSTRAINT "condiciones_horas_de_la_jornada_parcial" CHECK (("planilla"."condiciones"."jornada" = 'parcial') = ("planilla"."condiciones"."horas_semanales" is not null) and ("planilla"."condiciones"."horas_semanales" is null or ("planilla"."condiciones"."horas_semanales" > 0 and "planilla"."condiciones"."horas_semanales" < 48))),
	CONSTRAINT "condiciones_salario_no_negativo" CHECK ("planilla"."condiciones"."salario_base" is null or "planilla"."condiciones"."salario_base" >= 0),
	CONSTRAINT "condiciones_salario_con_unidad" CHECK (("planilla"."condiciones"."salario_base" is null) = ("planilla"."condiciones"."unidad_del_salario" is null)),
	CONSTRAINT "condiciones_unidad_valida" CHECK ("planilla"."condiciones"."unidad_del_salario" is null or "planilla"."condiciones"."unidad_del_salario" in ('mes', 'quincena', 'semana', 'dia', 'hora')),
	CONSTRAINT "condiciones_unidad_por_tipo_de_pago" CHECK ("planilla"."condiciones"."unidad_del_salario" is null or ("planilla"."condiciones"."tipo_de_pago" = 'mixto') or ("planilla"."condiciones"."tipo_de_pago" = 'sueldo' and "planilla"."condiciones"."unidad_del_salario" in ('mes', 'quincena', 'semana')) or ("planilla"."condiciones"."tipo_de_pago" = 'jornal' and "planilla"."condiciones"."unidad_del_salario" in ('dia', 'hora'))),
	CONSTRAINT "condiciones_destajo_sin_salario" CHECK ("planilla"."condiciones"."tipo_de_pago" <> 'destajo' or "planilla"."condiciones"."salario_base" is null),
	CONSTRAINT "condiciones_salario_obligatorio" CHECK ("planilla"."condiciones"."tipo_de_pago" = 'destajo' or "planilla"."condiciones"."salario_base" is not null)
);
--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."grupos_de_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"periodicidad" text NOT NULL,
	"fecha_ancla" date NOT NULL,
	"localidad_id" uuid,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "grupos_de_pago_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "grupos_de_pago_nombre_unico" UNIQUE("empresa_id","nombre"),
	CONSTRAINT "grupos_de_pago_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "grupos_de_pago_codigo_valido" CHECK ("planilla"."grupos_de_pago"."codigo" ~ '^[A-Z0-9-]{1,12}$'),
	CONSTRAINT "grupos_de_pago_nombre_valido" CHECK (char_length(trim("planilla"."grupos_de_pago"."nombre")) between 1 and 80),
	CONSTRAINT "grupos_de_pago_periodicidad_valida" CHECK ("planilla"."grupos_de_pago"."periodicidad" in ('mensual', 'quincenal', 'catorcenal', 'semanal'))
);
--> statement-breakpoint
ALTER TABLE "planilla"."grupos_de_pago" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."relaciones_laborales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"trabajador_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"fecha_de_inicio" date NOT NULL,
	"fecha_de_fin" date,
	"tipo_de_contrato" text NOT NULL,
	"fecha_de_fin_estimada" date,
	"contrato_escrito" boolean DEFAULT false NOT NULL,
	"fecha_de_registro_mintrab" date,
	"causa_de_fin" text,
	"observaciones" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "relaciones_laborales_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "relaciones_laborales_fin_valido" CHECK ("planilla"."relaciones_laborales"."fecha_de_fin" is null or "planilla"."relaciones_laborales"."fecha_de_fin" >= "planilla"."relaciones_laborales"."fecha_de_inicio"),
	CONSTRAINT "relaciones_laborales_contrato_valido" CHECK ("planilla"."relaciones_laborales"."tipo_de_contrato" in ('indefinido', 'plazo_fijo', 'obra_determinada')),
	CONSTRAINT "relaciones_laborales_fin_estimado_valido" CHECK (("planilla"."relaciones_laborales"."tipo_de_contrato" = 'indefinido') = ("planilla"."relaciones_laborales"."fecha_de_fin_estimada" is null) and ("planilla"."relaciones_laborales"."fecha_de_fin_estimada" is null or "planilla"."relaciones_laborales"."fecha_de_fin_estimada" >= "planilla"."relaciones_laborales"."fecha_de_inicio")),
	CONSTRAINT "relaciones_laborales_causa_valida" CHECK (("planilla"."relaciones_laborales"."fecha_de_fin" is null) = ("planilla"."relaciones_laborales"."causa_de_fin" is null) and ("planilla"."relaciones_laborales"."causa_de_fin" is null or "planilla"."relaciones_laborales"."causa_de_fin" in ('renuncia', 'despido_justificado', 'despido_injustificado', 'mutuo_acuerdo', 'fin_de_plazo_u_obra', 'fallecimiento', 'otra')))
);
--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."trabajadores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"tercero_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"sexo" char(1) NOT NULL,
	"fecha_de_nacimiento" date,
	"mayoria_declarada_por" uuid,
	"mayoria_declarada_en" timestamp with time zone,
	"vecindad_departamento_codigo" char(2) NOT NULL,
	"vecindad_municipio_codigo" char(2) NOT NULL,
	"nacionalidad" char(2) DEFAULT 'GT' NOT NULL,
	"estado_civil" text,
	"hijos" smallint,
	"afiliado_igss" boolean NOT NULL,
	"numero_de_afiliacion" text,
	"motivo_sin_igss" text,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid,
	"forma_de_pago" text NOT NULL,
	"banco" text,
	"tipo_de_cuenta" text,
	"numero_de_cuenta" text,
	"cuenta_cambiada_en" timestamp with time zone,
	"cuenta_cambiada_por" uuid,
	"datos_incompletos" boolean DEFAULT false NOT NULL,
	"incompleto_desde" date,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "trabajadores_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "trabajadores_tercero_unico" UNIQUE("empresa_id","tercero_id"),
	CONSTRAINT "trabajadores_codigo_unico" UNIQUE("empresa_id","codigo"),
	CONSTRAINT "trabajadores_codigo_valido" CHECK ("planilla"."trabajadores"."codigo" ~ '^[A-Z0-9-]{1,12}$'),
	CONSTRAINT "trabajadores_sexo_valido" CHECK ("planilla"."trabajadores"."sexo" in ('F', 'M')),
	CONSTRAINT "trabajadores_hijos_validos" CHECK ("planilla"."trabajadores"."hijos" is null or "planilla"."trabajadores"."hijos" between 0 and 40),
	CONSTRAINT "trabajadores_forma_de_pago_valida" CHECK ("planilla"."trabajadores"."forma_de_pago" in ('transferencia', 'cheque', 'efectivo')),
	CONSTRAINT "trabajadores_afiliacion_valida" CHECK (("planilla"."trabajadores"."afiliado_igss" or "planilla"."trabajadores"."motivo_sin_igss" is not null) and ("planilla"."trabajadores"."numero_de_afiliacion" is null or ("planilla"."trabajadores"."afiliado_igss" and "planilla"."trabajadores"."numero_de_afiliacion" ~ '^[0-9]{1,13}$'))),
	CONSTRAINT "trabajadores_motivo_sin_igss_valido" CHECK ("planilla"."trabajadores"."motivo_sin_igss" is null or char_length("planilla"."trabajadores"."motivo_sin_igss") between 10 and 300),
	CONSTRAINT "trabajadores_cuenta_completa" CHECK (("planilla"."trabajadores"."banco" is null) = ("planilla"."trabajadores"."numero_de_cuenta" is null) and ("planilla"."trabajadores"."banco" is null) = ("planilla"."trabajadores"."tipo_de_cuenta" is null)),
	CONSTRAINT "trabajadores_tipo_de_cuenta_valido" CHECK ("planilla"."trabajadores"."tipo_de_cuenta" is null or "planilla"."trabajadores"."tipo_de_cuenta" in ('monetaria', 'ahorro')),
	CONSTRAINT "trabajadores_transferencia_con_cuenta" CHECK ("planilla"."trabajadores"."forma_de_pago" <> 'transferencia' or "planilla"."trabajadores"."numero_de_cuenta" is not null),
	CONSTRAINT "trabajadores_mayoria_en_pareja" CHECK (("planilla"."trabajadores"."mayoria_declarada_por" is null) = ("planilla"."trabajadores"."mayoria_declarada_en" is null)),
	CONSTRAINT "trabajadores_mayoria_de_edad_requerida" CHECK ("planilla"."trabajadores"."fecha_de_nacimiento" is not null or "planilla"."trabajadores"."mayoria_declarada_por" is not null),
	CONSTRAINT "trabajadores_incompleto_en_pareja" CHECK ("planilla"."trabajadores"."datos_incompletos" = ("planilla"."trabajadores"."incompleto_desde" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."accesos_a_grupos_de_pago" ADD CONSTRAINT "accesos_a_grupos_de_pago_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."accesos_a_grupos_de_pago" ADD CONSTRAINT "accesos_a_grupos_de_pago_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."accesos_a_grupos_de_pago" ADD CONSTRAINT "accesos_a_grupos_de_pago_miembro_fk" FOREIGN KEY ("empresa_id","usuario_id") REFERENCES "core"."empresa_usuarios"("empresa_id","usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_condicion" ADD CONSTRAINT "conceptos_de_condicion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_condicion" ADD CONSTRAINT "conceptos_de_condicion_condicion_fk" FOREIGN KEY ("condicion_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."condiciones"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."conceptos_de_condicion" ADD CONSTRAINT "conceptos_de_condicion_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "planilla"."conceptos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_departamento_fk" FOREIGN KEY ("departamento_id","empresa_id") REFERENCES "empresas"."departamentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_puesto_fk" FOREIGN KEY ("puesto_id","empresa_id") REFERENCES "planilla"."puestos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."grupos_de_pago" ADD CONSTRAINT "grupos_de_pago_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."grupos_de_pago" ADD CONSTRAINT "grupos_de_pago_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_mayoria_declarada_por_usuarios_id_fk" FOREIGN KEY ("mayoria_declarada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_cuenta_cambiada_por_usuarios_id_fk" FOREIGN KEY ("cuenta_cambiada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_tercero_fk" FOREIGN KEY ("tercero_id","cuenta_id") REFERENCES "terceros"."terceros"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_grupo_fk" FOREIGN KEY ("grupo_de_pago_id","empresa_id") REFERENCES "planilla"."grupos_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."trabajadores" ADD CONSTRAINT "trabajadores_vecindad_fk" FOREIGN KEY ("vecindad_departamento_codigo","vecindad_municipio_codigo") REFERENCES "core"."municipios"("departamento_codigo","codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accesos_a_grupos_de_pago_grupo_idx" ON "planilla"."accesos_a_grupos_de_pago" USING btree ("grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "conceptos_de_condicion_concepto_idx" ON "planilla"."conceptos_de_condicion" USING btree ("concepto_id");--> statement-breakpoint
CREATE INDEX "condiciones_relacion_idx" ON "planilla"."condiciones" USING btree ("relacion_id");--> statement-breakpoint
CREATE INDEX "condiciones_grupo_idx" ON "planilla"."condiciones" USING btree ("grupo_de_pago_id");--> statement-breakpoint
CREATE INDEX "condiciones_localidad_idx" ON "planilla"."condiciones" USING btree ("localidad_id");--> statement-breakpoint
CREATE INDEX "condiciones_departamento_idx" ON "planilla"."condiciones" USING btree ("departamento_id") WHERE "planilla"."condiciones"."departamento_id" is not null;--> statement-breakpoint
CREATE INDEX "condiciones_puesto_vigente_idx" ON "planilla"."condiciones" USING btree ("puesto_id") WHERE "planilla"."condiciones"."vigente_hasta" is null;--> statement-breakpoint
CREATE INDEX "grupos_de_pago_localidad_idx" ON "planilla"."grupos_de_pago" USING btree ("localidad_id") WHERE "planilla"."grupos_de_pago"."localidad_id" is not null;--> statement-breakpoint
CREATE INDEX "relaciones_laborales_trabajador_idx" ON "planilla"."relaciones_laborales" USING btree ("trabajador_id");--> statement-breakpoint
CREATE INDEX "relaciones_laborales_vencimiento_idx" ON "planilla"."relaciones_laborales" USING btree ("empresa_id","fecha_de_fin_estimada") WHERE "planilla"."relaciones_laborales"."fecha_de_fin" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "trabajadores_afiliacion_unica" ON "planilla"."trabajadores" USING btree ("empresa_id","numero_de_afiliacion") WHERE "planilla"."trabajadores"."numero_de_afiliacion" is not null;--> statement-breakpoint
CREATE INDEX "trabajadores_localidad_idx" ON "planilla"."trabajadores" USING btree ("localidad_id");--> statement-breakpoint
CREATE INDEX "trabajadores_grupo_idx" ON "planilla"."trabajadores" USING btree ("grupo_de_pago_id") WHERE "planilla"."trabajadores"."grupo_de_pago_id" is not null;--> statement-breakpoint
CREATE INDEX "trabajadores_cuenta_idx" ON "planilla"."trabajadores" USING btree ("empresa_id","banco","numero_de_cuenta") WHERE "planilla"."trabajadores"."numero_de_cuenta" is not null;--> statement-breakpoint
CREATE INDEX "trabajadores_duplicados_idx" ON "planilla"."trabajadores" USING btree ("empresa_id","vecindad_departamento_codigo","vecindad_municipio_codigo","sexo");--> statement-breakpoint
CREATE INDEX "trabajadores_mayoria_idx" ON "planilla"."trabajadores" USING btree ("mayoria_declarada_por") WHERE "planilla"."trabajadores"."mayoria_declarada_por" is not null;--> statement-breakpoint
CREATE INDEX "trabajadores_incompletos_idx" ON "planilla"."trabajadores" USING btree ("empresa_id") WHERE "planilla"."trabajadores"."datos_incompletos";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."accesos_a_grupos_de_pago" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "asignar_para_asignar" ON "planilla"."accesos_a_grupos_de_pago" AS RESTRICTIVE FOR INSERT TO "arrancar_app" WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "cambiar_para_asignar" ON "planilla"."accesos_a_grupos_de_pago" AS RESTRICTIVE FOR UPDATE TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ','))) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "quitar_para_asignar" ON "planilla"."accesos_a_grupos_de_pago" AS RESTRICTIVE FOR DELETE TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."conceptos_de_condicion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."conceptos_de_condicion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."conceptos_de_condicion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."condiciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."condiciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."condiciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."grupos_de_pago" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_ver" ON "planilla"."grupos_de_pago" AS RESTRICTIVE FOR SELECT TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')) or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_cambiar" ON "planilla"."grupos_de_pago" AS RESTRICTIVE FOR UPDATE TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_eliminar" ON "planilla"."grupos_de_pago" AS RESTRICTIVE FOR DELETE TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."grupos_de_pago" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (localidad_id is null or 'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."relaciones_laborales" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."relaciones_laborales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."relaciones_laborales" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."trabajadores" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."trabajadores" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."trabajadores" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK (grupo_de_pago_id is null or 'planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));