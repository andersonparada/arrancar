CREATE TABLE "parcelas"."dibujos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"metodo" text NOT NULL,
	"formato_de_archivo" text,
	"sistema_de_origen" text NOT NULL,
	"hecho_el" date NOT NULL,
	"realizado_por" text,
	"geometria" jsonb NOT NULL,
	"esquinas" jsonb,
	"vertices" smallint NOT NULL,
	"area_calculada_m2" numeric(14, 2) NOT NULL,
	"perimetro_m" numeric(12, 2) NOT NULL,
	"margen_m2" numeric(14, 2),
	"precision_tipica_m" numeric(6, 1),
	"precision_peor_m" numeric(6, 1),
	"error_de_cierre_m" numeric(6, 1),
	"nombre_de_archivo" text,
	"huella_de_archivo" text,
	"en_el_plano" boolean NOT NULL,
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "dibujos_id_empresa_parcela_unico" UNIQUE("id","empresa_id","parcela_id"),
	CONSTRAINT "dibujos_clave_unica" UNIQUE("empresa_id","clave_de_idempotencia"),
	CONSTRAINT "dibujos_metodo_valido" CHECK ("parcelas"."dibujos"."metodo" in ('esquinas', 'recorrido', 'mixto', 'archivo', 'tabla')),
	CONSTRAINT "dibujos_formato_valido" CHECK (("parcelas"."dibujos"."metodo" = 'archivo') = ("parcelas"."dibujos"."formato_de_archivo" is not null) and ("parcelas"."dibujos"."formato_de_archivo" is null or "parcelas"."dibujos"."formato_de_archivo" in ('kml', 'kmz', 'gpx', 'dxf'))),
	CONSTRAINT "dibujos_sistema_valido" CHECK ("parcelas"."dibujos"."sistema_de_origen" in ('wgs84', 'gtm', 'utm15', 'utm16')),
	CONSTRAINT "dibujos_realizado_por_valido" CHECK ("parcelas"."dibujos"."realizado_por" is null or char_length(trim("parcelas"."dibujos"."realizado_por")) between 1 and 120),
	CONSTRAINT "dibujos_archivo_completo" CHECK (("parcelas"."dibujos"."nombre_de_archivo" is null) = ("parcelas"."dibujos"."huella_de_archivo" is null)),
	CONSTRAINT "dibujos_geometria_valida" CHECK ("parcelas"."dibujos"."geometria"->>'type' = 'MultiPolygon'),
	CONSTRAINT "dibujos_geometria_de_tamano" CHECK (octet_length("parcelas"."dibujos"."geometria"::text) <= 262144),
	CONSTRAINT "dibujos_esquinas_de_tamano" CHECK ("parcelas"."dibujos"."esquinas" is null or octet_length("parcelas"."dibujos"."esquinas"::text) <= 262144),
	CONSTRAINT "dibujos_vertices_validos" CHECK ("parcelas"."dibujos"."vertices" between 3 and 2000),
	CONSTRAINT "dibujos_medidas_positivas" CHECK ("parcelas"."dibujos"."area_calculada_m2" > 0 and "parcelas"."dibujos"."perimetro_m" > 0 and ("parcelas"."dibujos"."margen_m2" is null or "parcelas"."dibujos"."margen_m2" >= 0)),
	CONSTRAINT "dibujos_precision_de_la_caminata" CHECK (("parcelas"."dibujos"."metodo" in ('esquinas', 'recorrido', 'mixto')) = ("parcelas"."dibujos"."precision_tipica_m" is not null) and ("parcelas"."dibujos"."metodo" in ('esquinas', 'recorrido', 'mixto')) = ("parcelas"."dibujos"."precision_peor_m" is not null) and ("parcelas"."dibujos"."precision_tipica_m" is null or "parcelas"."dibujos"."precision_peor_m" >= "parcelas"."dibujos"."precision_tipica_m")),
	CONSTRAINT "dibujos_cierre_valido" CHECK ("parcelas"."dibujos"."error_de_cierre_m" is null or "parcelas"."dibujos"."error_de_cierre_m" >= 0),
	CONSTRAINT "dibujos_estado_valido" CHECK ("parcelas"."dibujos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "dibujos_plano_solo_vigente" CHECK (not "parcelas"."dibujos"."en_el_plano" or "parcelas"."dibujos"."estado" = 'vigente'),
	CONSTRAINT "dibujos_anulacion_completa" CHECK (("parcelas"."dibujos"."estado" = 'anulado') = ("parcelas"."dibujos"."anulado_en" is not null and "parcelas"."dibujos"."anulado_por" is not null and "parcelas"."dibujos"."motivo_de_anulacion" is not null)),
	CONSTRAINT "dibujos_motivo_valido" CHECK ("parcelas"."dibujos"."motivo_de_anulacion" is null or char_length(trim("parcelas"."dibujos"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ADD CONSTRAINT "dibujos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ADD CONSTRAINT "dibujos_parcela_fk" FOREIGN KEY ("parcela_id","empresa_id","localidad_id") REFERENCES "parcelas"."parcelas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dibujos_en_el_plano_unico" ON "parcelas"."dibujos" USING btree ("parcela_id") WHERE "parcelas"."dibujos"."en_el_plano";--> statement-breakpoint
CREATE INDEX "dibujos_parcela_idx" ON "parcelas"."dibujos" USING btree ("parcela_id","hecho_el" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "dibujos_plano_idx" ON "parcelas"."dibujos" USING btree ("empresa_id","localidad_id") WHERE "parcelas"."dibujos"."en_el_plano";--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "parcelas"."dibujos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "parcelas"."dibujos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));