CREATE TABLE "ganaderia"."movimientos_de_lote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"categoria" text NOT NULL,
	"cabezas" integer NOT NULL,
	"peso_total_kg" numeric(10, 2),
	"compra_id" uuid,
	"baja_id" uuid,
	"traslado_id" uuid,
	"parto_id" uuid,
	"conteo_id" uuid,
	"par_id" uuid,
	"retiro_de_carne_hasta" date,
	"retiro_producto_id" uuid,
	"detalle" text,
	"clave_de_captura" uuid,
	"renglon" smallint DEFAULT 1 NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "movimientos_de_lote_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "movimientos_de_lote_tipo_valido" CHECK ("ganaderia"."movimientos_de_lote"."tipo" in ('alta_inicial', 'nacimiento', 'recibido_de_tercero', 'otra_alta', 'compra', 'paso_entrada', 'traslado_entrada', 'muerte', 'descarte', 'baja', 'paso_salida', 'traslado_salida')),
	CONSTRAINT "movimientos_de_lote_categoria_valida" CHECK ("ganaderia"."movimientos_de_lote"."categoria" in ('ternera', 'destete_hembra', 'novilla', 'vaca', 'ternero', 'destete_macho', 'torete', 'novillo', 'toro', 'cordera', 'borrega', 'oveja', 'cordero', 'borrego', 'capon', 'carnero', 'cabrita', 'cabra_de_reemplazo', 'cabra', 'cabrito', 'macho_joven', 'castrado', 'macho_cabrio', 'potranca', 'yegua', 'potro', 'caballo', 'semental', 'cria_de_burro', 'burra', 'burro', 'garanon', 'muleto', 'mula', 'macho_mular', 'primeriza', 'cerda', 'verraco', 'lechon', 'destetado', 'cerdo_de_engorde', 'pollo_de_engorde', 'pollita', 'polla', 'gallina', 'gallo', 'otra_ave')),
	CONSTRAINT "movimientos_de_lote_cabezas_rango" CHECK ("ganaderia"."movimientos_de_lote"."cabezas" between 1 and 1000000),
	CONSTRAINT "movimientos_de_lote_peso_positivo" CHECK ("ganaderia"."movimientos_de_lote"."peso_total_kg" is null or "ganaderia"."movimientos_de_lote"."peso_total_kg" > 0),
	CONSTRAINT "movimientos_de_lote_detalle_largo" CHECK (("ganaderia"."movimientos_de_lote"."detalle" is null or (char_length("ganaderia"."movimientos_de_lote"."detalle") between 1 and 300 and "ganaderia"."movimientos_de_lote"."detalle" = btrim("ganaderia"."movimientos_de_lote"."detalle")))),
	CONSTRAINT "movimientos_de_lote_otra_alta_con_detalle" CHECK ("ganaderia"."movimientos_de_lote"."tipo" <> 'otra_alta' or "ganaderia"."movimientos_de_lote"."detalle" is not null),
	CONSTRAINT "movimientos_de_lote_compra_segun_tipo" CHECK (("ganaderia"."movimientos_de_lote"."tipo" = 'compra') = ("ganaderia"."movimientos_de_lote"."compra_id" is not null)),
	CONSTRAINT "movimientos_de_lote_baja_segun_tipo" CHECK (("ganaderia"."movimientos_de_lote"."tipo" = 'baja') = ("ganaderia"."movimientos_de_lote"."baja_id" is not null)),
	CONSTRAINT "movimientos_de_lote_traslado_segun_tipo" CHECK (("ganaderia"."movimientos_de_lote"."tipo" in ('traslado_salida', 'traslado_entrada')) = ("ganaderia"."movimientos_de_lote"."traslado_id" is not null)),
	CONSTRAINT "movimientos_de_lote_par_segun_tipo" CHECK (("ganaderia"."movimientos_de_lote"."tipo" in ('paso_salida', 'paso_entrada', 'traslado_salida', 'traslado_entrada')) = ("ganaderia"."movimientos_de_lote"."par_id" is not null)),
	CONSTRAINT "movimientos_de_lote_retiro" CHECK (("ganaderia"."movimientos_de_lote"."retiro_de_carne_hasta" is null) = ("ganaderia"."movimientos_de_lote"."retiro_producto_id" is null) and ("ganaderia"."movimientos_de_lote"."retiro_de_carne_hasta" is null or "ganaderia"."movimientos_de_lote"."tipo" in ('paso_entrada', 'traslado_entrada'))),
	CONSTRAINT "movimientos_de_lote_estado_valido" CHECK ("ganaderia"."movimientos_de_lote"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "movimientos_de_lote_anulacion_completa" CHECK (("ganaderia"."movimientos_de_lote"."estado" = 'anulado') = ("ganaderia"."movimientos_de_lote"."anulado_en" is not null) and ("ganaderia"."movimientos_de_lote"."anulado_en" is not null) = ("ganaderia"."movimientos_de_lote"."anulado_por" is not null) and ("ganaderia"."movimientos_de_lote"."anulado_por" is not null) = ("ganaderia"."movimientos_de_lote"."motivo_de_anulacion" is not null)),
	CONSTRAINT "movimientos_de_lote_motivo_de_anulacion_rango" CHECK ("ganaderia"."movimientos_de_lote"."motivo_de_anulacion" is null or char_length("ganaderia"."movimientos_de_lote"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "manejo" text DEFAULT 'por_animal' NOT NULL;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "propiedad" text;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "propietario_id" uuid;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "propietario" text;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "porcentaje_propio" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD COLUMN "linea_genetica" text;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_producto_fk" FOREIGN KEY ("retiro_producto_id","empresa_id") REFERENCES "ganaderia"."productos_sanitarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_compra_fk" FOREIGN KEY ("compra_id","empresa_id") REFERENCES "ganaderia"."compras"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_baja_fk" FOREIGN KEY ("baja_id","empresa_id") REFERENCES "ganaderia"."bajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_traslado_fk" FOREIGN KEY ("traslado_id","empresa_id") REFERENCES "ganaderia"."traslados"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_parto_fk" FOREIGN KEY ("parto_id","empresa_id") REFERENCES "ganaderia"."partos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."movimientos_de_lote" ADD CONSTRAINT "movimientos_de_lote_conteo_fk" FOREIGN KEY ("conteo_id","empresa_id") REFERENCES "ganaderia"."conteos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_saldo_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("lote_id","categoria","fecha") WHERE "ganaderia"."movimientos_de_lote"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_fecha_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("empresa_id","fecha") WHERE "ganaderia"."movimientos_de_lote"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_localidad_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("localidad_id");--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_producto_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("retiro_producto_id") WHERE "ganaderia"."movimientos_de_lote"."retiro_producto_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_lote_clave_unica" ON "ganaderia"."movimientos_de_lote" USING btree ("empresa_id","clave_de_captura","renglon") WHERE "ganaderia"."movimientos_de_lote"."clave_de_captura" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_lote_baja_unica" ON "ganaderia"."movimientos_de_lote" USING btree ("baja_id") WHERE "ganaderia"."movimientos_de_lote"."baja_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_compra_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("compra_id") WHERE "ganaderia"."movimientos_de_lote"."compra_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_traslado_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("traslado_id") WHERE "ganaderia"."movimientos_de_lote"."traslado_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_par_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("par_id") WHERE "ganaderia"."movimientos_de_lote"."par_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_conteo_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("conteo_id") WHERE "ganaderia"."movimientos_de_lote"."conteo_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_lote_parto_idx" ON "ganaderia"."movimientos_de_lote" USING btree ("parto_id") WHERE "ganaderia"."movimientos_de_lote"."parto_id" is not null;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_propietario_id_terceros_id_fk" FOREIGN KEY ("propietario_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_manejo_valido" CHECK ("ganaderia"."lotes"."manejo" in ('por_animal', 'por_cabezas'));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_manejo_de_la_especie" CHECK (case when "ganaderia"."lotes"."manejo" = 'por_cabezas' then "ganaderia"."lotes"."especie" in ('porcino', 'ovino', 'caprino', 'ave') else "ganaderia"."lotes"."especie" <> 'ave' end);--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_propiedad_con_cabezas" CHECK (("ganaderia"."lotes"."manejo" = 'por_cabezas') = ("ganaderia"."lotes"."propiedad" is not null));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_propiedad_valida" CHECK ("ganaderia"."lotes"."propiedad" is null or "ganaderia"."lotes"."propiedad" in ('propio', 'de_tercero', 'en_sociedad'));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_propietario" CHECK ((coalesce("ganaderia"."lotes"."propiedad", 'propio') = 'propio') = ("ganaderia"."lotes"."propietario" is null) and ("ganaderia"."lotes"."propietario" is null or char_length("ganaderia"."lotes"."propietario") between 1 and 150));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_porcentaje" CHECK (("ganaderia"."lotes"."propiedad" is not distinct from 'en_sociedad') = ("ganaderia"."lotes"."porcentaje_propio" is not null) and ("ganaderia"."lotes"."porcentaje_propio" is null or ("ganaderia"."lotes"."porcentaje_propio" > 0 and "ganaderia"."lotes"."porcentaje_propio" < 100)));--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_linea_genetica_largo" CHECK (("ganaderia"."lotes"."linea_genetica" is null or (char_length("ganaderia"."lotes"."linea_genetica") between 1 and 80 and "ganaderia"."lotes"."linea_genetica" = btrim("ganaderia"."lotes"."linea_genetica"))));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."movimientos_de_lote" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_lote_id" ON "ganaderia"."movimientos_de_lote" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.lotes p where p.id = movimientos_de_lote.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.lotes p where p.id = movimientos_de_lote.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));