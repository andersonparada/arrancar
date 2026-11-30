CREATE TABLE "activos_fijos"."inventario_lineas" (
	"inventario_id" uuid NOT NULL,
	"activo_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"resultado" text DEFAULT 'pendiente' NOT NULL,
	"localidad_encontrada_id" uuid,
	"estado_fisico" text,
	"observacion" text,
	"contado_en" timestamp with time zone,
	"contado_por" uuid,
	"leido_por_qr" boolean DEFAULT false NOT NULL,
	"cantidad_esperada" integer DEFAULT 1 NOT NULL,
	"cantidad_encontrada" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "inventario_lineas_pk" PRIMARY KEY("inventario_id","activo_id"),
	CONSTRAINT "inventario_lineas_resultado" CHECK ("activos_fijos"."inventario_lineas"."resultado" in ('pendiente', 'encontrado', 'no_encontrado', 'en_otra_ubicacion')),
	CONSTRAINT "inventario_lineas_estado_fisico" CHECK ("activos_fijos"."inventario_lineas"."estado_fisico" is null or "activos_fijos"."inventario_lineas"."estado_fisico" in ('bueno', 'regular', 'malo')),
	CONSTRAINT "inventario_lineas_localidad_encontrada" CHECK (("activos_fijos"."inventario_lineas"."resultado" = 'en_otra_ubicacion') = ("activos_fijos"."inventario_lineas"."localidad_encontrada_id" is not null)),
	CONSTRAINT "inventario_lineas_contado" CHECK (("activos_fijos"."inventario_lineas"."resultado" <> 'pendiente') = ("activos_fijos"."inventario_lineas"."contado_en" is not null)),
	CONSTRAINT "inventario_lineas_observacion" CHECK ("activos_fijos"."inventario_lineas"."observacion" is null or char_length(btrim("activos_fijos"."inventario_lineas"."observacion")) between 1 and 300),
	CONSTRAINT "inventario_lineas_cantidad_esperada" CHECK ("activos_fijos"."inventario_lineas"."cantidad_esperada" >= 1),
	CONSTRAINT "inventario_lineas_cantidad_encontrada" CHECK ("activos_fijos"."inventario_lineas"."cantidad_encontrada" is null or ("activos_fijos"."inventario_lineas"."cantidad_encontrada" >= 0 and "activos_fijos"."inventario_lineas"."resultado" = 'encontrado'))
);
--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_lineas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activos_fijos"."inventario_sobrantes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"inventario_id" uuid NOT NULL,
	"descripcion" text NOT NULL,
	"codigo_leido" text,
	"foto_archivo_id" uuid,
	"regularizado_con_activo_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "inventario_sobrantes_descripcion" CHECK (char_length(btrim("activos_fijos"."inventario_sobrantes"."descripcion")) between 1 and 300),
	CONSTRAINT "inventario_sobrantes_codigo" CHECK ("activos_fijos"."inventario_sobrantes"."codigo_leido" is null or char_length(btrim("activos_fijos"."inventario_sobrantes"."codigo_leido")) between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_sobrantes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activos_fijos"."inventarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" smallint NOT NULL,
	"localidad_id" uuid,
	"fecha_de_inicio" date NOT NULL,
	"estado" text DEFAULT 'en_curso' NOT NULL,
	"cerrado_en" timestamp with time zone,
	"cerrado_por" uuid,
	"participantes" text NOT NULL,
	"observaciones" text,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "inventarios_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "inventarios_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "inventarios_estado" CHECK ("activos_fijos"."inventarios"."estado" in ('en_curso', 'cerrado', 'anulado')),
	CONSTRAINT "inventarios_numero_positivo" CHECK ("activos_fijos"."inventarios"."numero" >= 1),
	CONSTRAINT "inventarios_cierre_completo" CHECK (("activos_fijos"."inventarios"."estado" = 'cerrado') = ("activos_fijos"."inventarios"."cerrado_en" is not null and "activos_fijos"."inventarios"."cerrado_por" is not null)),
	CONSTRAINT "inventarios_anulacion_completa" CHECK (("activos_fijos"."inventarios"."estado" = 'anulado') = ("activos_fijos"."inventarios"."anulado_en" is not null and "activos_fijos"."inventarios"."anulado_por" is not null and "activos_fijos"."inventarios"."motivo_de_anulacion" is not null)),
	CONSTRAINT "inventarios_participantes" CHECK (char_length(btrim("activos_fijos"."inventarios"."participantes")) between 1 and 500),
	CONSTRAINT "inventarios_observaciones" CHECK ("activos_fijos"."inventarios"."observaciones" is null or char_length(btrim("activos_fijos"."inventarios"."observaciones")) between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_lineas" ADD CONSTRAINT "inventario_lineas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_lineas" ADD CONSTRAINT "inventario_lineas_inventario_fk" FOREIGN KEY ("inventario_id","empresa_id") REFERENCES "activos_fijos"."inventarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_lineas" ADD CONSTRAINT "inventario_lineas_activo_fk" FOREIGN KEY ("activo_id","empresa_id") REFERENCES "activos_fijos"."activos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_lineas" ADD CONSTRAINT "inventario_lineas_localidad_fk" FOREIGN KEY ("localidad_encontrada_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_sobrantes" ADD CONSTRAINT "inventario_sobrantes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_sobrantes" ADD CONSTRAINT "inventario_sobrantes_foto_archivo_id_archivos_id_fk" FOREIGN KEY ("foto_archivo_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_sobrantes" ADD CONSTRAINT "inventario_sobrantes_inventario_fk" FOREIGN KEY ("inventario_id","empresa_id") REFERENCES "activos_fijos"."inventarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventario_sobrantes" ADD CONSTRAINT "inventario_sobrantes_activo_fk" FOREIGN KEY ("regularizado_con_activo_id","empresa_id") REFERENCES "activos_fijos"."activos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventarios" ADD CONSTRAINT "inventarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."inventarios" ADD CONSTRAINT "inventarios_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventario_lineas_resultado_idx" ON "activos_fijos"."inventario_lineas" USING btree ("inventario_id","resultado");--> statement-breakpoint
CREATE INDEX "inventario_lineas_activo_idx" ON "activos_fijos"."inventario_lineas" USING btree ("activo_id");--> statement-breakpoint
CREATE INDEX "inventario_sobrantes_inventario_idx" ON "activos_fijos"."inventario_sobrantes" USING btree ("inventario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventarios_en_curso_unico" ON "activos_fijos"."inventarios" USING btree ("empresa_id",coalesce("localidad_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "activos_fijos"."inventarios"."estado" = 'en_curso';--> statement-breakpoint
CREATE INDEX "inventarios_estado_idx" ON "activos_fijos"."inventarios" USING btree ("empresa_id","estado");--> statement-breakpoint
ALTER TABLE "activos_fijos"."bajas" ADD CONSTRAINT "bajas_inventario_fk" FOREIGN KEY ("inventario_id","empresa_id") REFERENCES "activos_fijos"."inventarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."traslados" ADD CONSTRAINT "traslados_inventario_fk" FOREIGN KEY ("inventario_id","empresa_id") REFERENCES "activos_fijos"."inventarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activos_fijos"."bajas" ADD CONSTRAINT "bajas_faltante_con_inventario" CHECK (("activos_fijos"."bajas"."causa" = 'faltante_de_inventario') = ("activos_fijos"."bajas"."inventario_id" is not null));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "activos_fijos"."inventario_lineas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "activos_fijos"."inventario_sobrantes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "activos_fijos"."inventarios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);