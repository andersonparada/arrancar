CREATE TABLE "ganaderia"."destetes_de_camada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"madre_id" uuid NOT NULL,
	"parto_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"cabezas" smallint NOT NULL,
	"peso_total_kg" numeric(8, 2),
	"sin_destetados" text,
	"lote_de_origen_id" uuid,
	"lote_de_destino_id" uuid,
	"par_id" uuid,
	"clave_de_captura" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "destetes_de_camada_cabezas_rango" CHECK ("ganaderia"."destetes_de_camada"."cabezas" between 0 and 60),
	CONSTRAINT "destetes_de_camada_peso" CHECK ("ganaderia"."destetes_de_camada"."peso_total_kg" is null or ("ganaderia"."destetes_de_camada"."peso_total_kg" > 0 and "ganaderia"."destetes_de_camada"."cabezas" > 0)),
	CONSTRAINT "destetes_de_camada_lote_de_origen" CHECK (("ganaderia"."destetes_de_camada"."cabezas" = 0) = ("ganaderia"."destetes_de_camada"."lote_de_origen_id" is null)),
	CONSTRAINT "destetes_de_camada_lote_de_destino" CHECK (("ganaderia"."destetes_de_camada"."cabezas" = 0) = ("ganaderia"."destetes_de_camada"."lote_de_destino_id" is null)),
	CONSTRAINT "destetes_de_camada_par" CHECK (("ganaderia"."destetes_de_camada"."cabezas" = 0) = ("ganaderia"."destetes_de_camada"."par_id" is null)),
	CONSTRAINT "destetes_de_camada_sin_destetados" CHECK (("ganaderia"."destetes_de_camada"."cabezas" = 0) = ("ganaderia"."destetes_de_camada"."sin_destetados" is not null) and ("ganaderia"."destetes_de_camada"."sin_destetados" is null or "ganaderia"."destetes_de_camada"."sin_destetados" in ('murieron', 'vendidos_o_pasados'))),
	CONSTRAINT "destetes_de_camada_estado_valido" CHECK ("ganaderia"."destetes_de_camada"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "destetes_de_camada_anulacion_completa" CHECK (("ganaderia"."destetes_de_camada"."estado" = 'anulado') = ("ganaderia"."destetes_de_camada"."anulado_en" is not null) and ("ganaderia"."destetes_de_camada"."anulado_en" is not null) = ("ganaderia"."destetes_de_camada"."anulado_por" is not null) and ("ganaderia"."destetes_de_camada"."anulado_por" is not null) = ("ganaderia"."destetes_de_camada"."motivo_de_anulacion" is not null)),
	CONSTRAINT "destetes_de_camada_motivo_de_anulacion_rango" CHECK ("ganaderia"."destetes_de_camada"."motivo_de_anulacion" is null or char_length("ganaderia"."destetes_de_camada"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ADD CONSTRAINT "destetes_de_camada_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ADD CONSTRAINT "destetes_de_camada_madre_id_fk" FOREIGN KEY ("madre_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."partos" ADD CONSTRAINT "partos_id_empresa_madre_unico" UNIQUE("id","empresa_id","madre_id");--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ADD CONSTRAINT "destetes_de_camada_parto_fk" FOREIGN KEY ("parto_id","empresa_id","madre_id") REFERENCES "ganaderia"."partos"("id","empresa_id","madre_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ADD CONSTRAINT "destetes_de_camada_lote_de_origen_fk" FOREIGN KEY ("lote_de_origen_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."destetes_de_camada" ADD CONSTRAINT "destetes_de_camada_lote_de_destino_fk" FOREIGN KEY ("lote_de_destino_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "destetes_de_camada_parto_vigente_unico" ON "ganaderia"."destetes_de_camada" USING btree ("parto_id") WHERE "ganaderia"."destetes_de_camada"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "destetes_de_camada_clave_unica" ON "ganaderia"."destetes_de_camada" USING btree ("empresa_id","clave_de_captura");--> statement-breakpoint
CREATE INDEX "destetes_de_camada_madre_idx" ON "ganaderia"."destetes_de_camada" USING btree ("madre_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "destetes_de_camada_origen_idx" ON "ganaderia"."destetes_de_camada" USING btree ("lote_de_origen_id") WHERE "ganaderia"."destetes_de_camada"."lote_de_origen_id" is not null;--> statement-breakpoint
CREATE INDEX "destetes_de_camada_destino_idx" ON "ganaderia"."destetes_de_camada" USING btree ("lote_de_destino_id") WHERE "ganaderia"."destetes_de_camada"."lote_de_destino_id" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."destetes_de_camada" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_madre_id" ON "ganaderia"."destetes_de_camada" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = destetes_de_camada.madre_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = destetes_de_camada.madre_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));