CREATE TABLE "ganaderia"."lactancias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"hembra_id" uuid NOT NULL,
	"parto_id" uuid,
	"desde" date NOT NULL,
	"hasta" date,
	"motivo_de_cierre" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lactancias_vigencia" CHECK ("ganaderia"."lactancias"."hasta" is null or "ganaderia"."lactancias"."hasta" >= "ganaderia"."lactancias"."desde"),
	CONSTRAINT "lactancias_cierre_con_fecha" CHECK (("ganaderia"."lactancias"."hasta" is null) = ("ganaderia"."lactancias"."motivo_de_cierre" is null)),
	CONSTRAINT "lactancias_motivo_valido" CHECK ("ganaderia"."lactancias"."motivo_de_cierre" is null or "ganaderia"."lactancias"."motivo_de_cierre" in ('secado', 'baja', 'otro'))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."lactancias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."partos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"madre_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"crias_vivas" smallint NOT NULL,
	"crias_muertas" smallint NOT NULL,
	"crias_momificadas" smallint DEFAULT 0 NOT NULL,
	"servicio_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "partos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "partos_tipo_valido" CHECK ("ganaderia"."partos"."tipo" in ('normal', 'asistido', 'cesarea', 'aborto', 'nacido_muerto')),
	CONSTRAINT "partos_estado_valido" CHECK ("ganaderia"."partos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "partos_crias_vivas_rango" CHECK ("ganaderia"."partos"."crias_vivas" between 0 and 30),
	CONSTRAINT "partos_crias_muertas_rango" CHECK ("ganaderia"."partos"."crias_muertas" between 0 and 30),
	CONSTRAINT "partos_crias_momificadas_rango" CHECK ("ganaderia"."partos"."crias_momificadas" between 0 and 30),
	CONSTRAINT "partos_sin_vivas_si_se_perdio" CHECK ("ganaderia"."partos"."tipo" not in ('aborto', 'nacido_muerto') or "ganaderia"."partos"."crias_vivas" = 0),
	CONSTRAINT "partos_con_crias" CHECK ("ganaderia"."partos"."tipo" = 'aborto' or "ganaderia"."partos"."crias_vivas" + "ganaderia"."partos"."crias_muertas" >= 1),
	CONSTRAINT "partos_anulacion_completa" CHECK (("ganaderia"."partos"."estado" = 'anulado') = ("ganaderia"."partos"."anulado_en" is not null) and ("ganaderia"."partos"."anulado_en" is not null) = ("ganaderia"."partos"."anulado_por" is not null) and ("ganaderia"."partos"."anulado_por" is not null) = ("ganaderia"."partos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "partos_motivo_de_anulacion_rango" CHECK ("ganaderia"."partos"."motivo_de_anulacion" is null or char_length("ganaderia"."partos"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."partos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."diagnosticos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"hembra_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"metodo" text NOT NULL,
	"resultado" text NOT NULL,
	"dias_de_gestacion" integer,
	"fecha_probable_de_parto" date,
	"servicio_id" uuid,
	"jornada_id" uuid,
	"clave_de_captura" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "diagnosticos_metodo_valido" CHECK ("ganaderia"."diagnosticos"."metodo" in ('palpacion', 'ecografia', 'otro')),
	CONSTRAINT "diagnosticos_resultado_valido" CHECK ("ganaderia"."diagnosticos"."resultado" in ('prenada', 'vacia', 'dudosa')),
	CONSTRAINT "diagnosticos_dias_de_gestacion_rango" CHECK ("ganaderia"."diagnosticos"."dias_de_gestacion" is null or "ganaderia"."diagnosticos"."dias_de_gestacion" between 0 and 300),
	CONSTRAINT "diagnosticos_dias_con_prenez" CHECK (("ganaderia"."diagnosticos"."resultado" = 'prenada') = ("ganaderia"."diagnosticos"."dias_de_gestacion" is not null)),
	CONSTRAINT "diagnosticos_fecha_probable_con_prenez" CHECK (("ganaderia"."diagnosticos"."resultado" = 'prenada') = ("ganaderia"."diagnosticos"."fecha_probable_de_parto" is not null))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."diagnosticos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ganaderia"."servicios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"hembra_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"toro_id" uuid,
	"toro_externo" text,
	"responsable" text,
	"jornada_id" uuid,
	"clave_de_captura" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "servicios_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "servicios_tipo_valido" CHECK ("ganaderia"."servicios"."tipo" in ('monta_natural', 'inseminacion', 'transferencia')),
	CONSTRAINT "servicios_toro_unico" CHECK ("ganaderia"."servicios"."toro_id" is null or "ganaderia"."servicios"."toro_externo" is null),
	CONSTRAINT "servicios_toro_externo_largo" CHECK (("ganaderia"."servicios"."toro_externo" is null or (char_length("ganaderia"."servicios"."toro_externo") between 1 and 120 and "ganaderia"."servicios"."toro_externo" = btrim("ganaderia"."servicios"."toro_externo")))),
	CONSTRAINT "servicios_responsable_largo" CHECK (("ganaderia"."servicios"."responsable" is null or (char_length("ganaderia"."servicios"."responsable") between 1 and 120 and "ganaderia"."servicios"."responsable" = btrim("ganaderia"."servicios"."responsable"))))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."servicios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" DROP CONSTRAINT "animales_origen_valido";--> statement-breakpoint
ALTER TABLE "ganaderia"."lactancias" ADD CONSTRAINT "lactancias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lactancias" ADD CONSTRAINT "lactancias_hembra_id_fk" FOREIGN KEY ("hembra_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lactancias" ADD CONSTRAINT "lactancias_parto_fk" FOREIGN KEY ("parto_id","empresa_id") REFERENCES "ganaderia"."partos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."partos" ADD CONSTRAINT "partos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."partos" ADD CONSTRAINT "partos_madre_id_fk" FOREIGN KEY ("madre_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."partos" ADD CONSTRAINT "partos_servicio_fk" FOREIGN KEY ("servicio_id","empresa_id") REFERENCES "ganaderia"."servicios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."diagnosticos" ADD CONSTRAINT "diagnosticos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."diagnosticos" ADD CONSTRAINT "diagnosticos_hembra_id_fk" FOREIGN KEY ("hembra_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."diagnosticos" ADD CONSTRAINT "diagnosticos_servicio_fk" FOREIGN KEY ("servicio_id","empresa_id") REFERENCES "ganaderia"."servicios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."diagnosticos" ADD CONSTRAINT "diagnosticos_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."servicios" ADD CONSTRAINT "servicios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."servicios" ADD CONSTRAINT "servicios_hembra_id_fk" FOREIGN KEY ("hembra_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."servicios" ADD CONSTRAINT "servicios_toro_fk" FOREIGN KEY ("toro_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."servicios" ADD CONSTRAINT "servicios_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lactancias_hembra_idx" ON "ganaderia"."lactancias" USING btree ("hembra_id","desde" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "lactancias_parto_idx" ON "ganaderia"."lactancias" USING btree ("parto_id") WHERE "ganaderia"."lactancias"."parto_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "partos_madre_fecha_vigente_unico" ON "ganaderia"."partos" USING btree ("madre_id","fecha") WHERE "ganaderia"."partos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "partos_madre_idx" ON "ganaderia"."partos" USING btree ("madre_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "diagnosticos_clave_de_captura_unica" ON "ganaderia"."diagnosticos" USING btree ("empresa_id","clave_de_captura") WHERE "ganaderia"."diagnosticos"."clave_de_captura" is not null;--> statement-breakpoint
CREATE INDEX "diagnosticos_hembra_idx" ON "ganaderia"."diagnosticos" USING btree ("hembra_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "diagnosticos_jornada_idx" ON "ganaderia"."diagnosticos" USING btree ("jornada_id") WHERE "ganaderia"."diagnosticos"."jornada_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "servicios_clave_de_captura_unica" ON "ganaderia"."servicios" USING btree ("empresa_id","clave_de_captura") WHERE "ganaderia"."servicios"."clave_de_captura" is not null;--> statement-breakpoint
CREATE INDEX "servicios_hembra_idx" ON "ganaderia"."servicios" USING btree ("hembra_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "servicios_jornada_idx" ON "ganaderia"."servicios" USING btree ("jornada_id") WHERE "ganaderia"."servicios"."jornada_id" is not null;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_parto_fk" FOREIGN KEY ("parto_id","empresa_id") REFERENCES "ganaderia"."partos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."animales" ADD CONSTRAINT "animales_origen_valido" CHECK ("ganaderia"."animales"."origen" in ('inventario_inicial', 'nacimiento', 'otra', 'recibido_de_tercero'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."lactancias" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_hembra_id" ON "ganaderia"."lactancias" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = lactancias.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = lactancias.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."partos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_madre_id" ON "ganaderia"."partos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = partos.madre_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = partos.madre_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."diagnosticos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_hembra_id" ON "ganaderia"."diagnosticos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = diagnosticos.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = diagnosticos.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."servicios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_hembra_id" ON "ganaderia"."servicios" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = servicios.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = servicios.hembra_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));