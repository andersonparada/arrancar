CREATE TABLE "ganaderia"."aplicaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"producto_id" uuid NOT NULL,
	"motivo" text,
	"dosis" numeric(10, 3),
	"unidad_de_dosis" text,
	"via" text,
	"aplicado_por" text,
	"retiro_de_leche_hasta" date,
	"retiro_de_carne_hasta" date,
	"jornada_id" uuid,
	"clave_de_captura" uuid,
	"documento_de_inventario_id" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "aplicaciones_via_valida" CHECK ("ganaderia"."aplicaciones"."via" is null or "ganaderia"."aplicaciones"."via" in ('subcutanea', 'intramuscular', 'oral', 'topica', 'intramamaria', 'otra')),
	CONSTRAINT "aplicaciones_unidad_de_dosis_valida" CHECK ("ganaderia"."aplicaciones"."unidad_de_dosis" is null or "ganaderia"."aplicaciones"."unidad_de_dosis" in ('ml', 'cc', 'g', 'mg', 'dosis', 'tableta', 'otra')),
	CONSTRAINT "aplicaciones_estado_valido" CHECK ("ganaderia"."aplicaciones"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "aplicaciones_dosis_con_unidad" CHECK (("ganaderia"."aplicaciones"."dosis" is null) = ("ganaderia"."aplicaciones"."unidad_de_dosis" is null)),
	CONSTRAINT "aplicaciones_dosis_positiva" CHECK ("ganaderia"."aplicaciones"."dosis" is null or "ganaderia"."aplicaciones"."dosis" > 0),
	CONSTRAINT "aplicaciones_motivo_largo" CHECK (("ganaderia"."aplicaciones"."motivo" is null or (char_length("ganaderia"."aplicaciones"."motivo") between 1 and 200 and "ganaderia"."aplicaciones"."motivo" = btrim("ganaderia"."aplicaciones"."motivo")))),
	CONSTRAINT "aplicaciones_aplicado_por_largo" CHECK (("ganaderia"."aplicaciones"."aplicado_por" is null or (char_length("ganaderia"."aplicaciones"."aplicado_por") between 1 and 120 and "ganaderia"."aplicaciones"."aplicado_por" = btrim("ganaderia"."aplicaciones"."aplicado_por")))),
	CONSTRAINT "aplicaciones_retiro_de_leche_desde_la_fecha" CHECK ("ganaderia"."aplicaciones"."retiro_de_leche_hasta" is null or "ganaderia"."aplicaciones"."retiro_de_leche_hasta" >= "ganaderia"."aplicaciones"."fecha"),
	CONSTRAINT "aplicaciones_retiro_de_carne_desde_la_fecha" CHECK ("ganaderia"."aplicaciones"."retiro_de_carne_hasta" is null or "ganaderia"."aplicaciones"."retiro_de_carne_hasta" >= "ganaderia"."aplicaciones"."fecha"),
	CONSTRAINT "aplicaciones_anulacion_completa" CHECK (("ganaderia"."aplicaciones"."estado" = 'anulada') = ("ganaderia"."aplicaciones"."anulado_en" is not null) and ("ganaderia"."aplicaciones"."anulado_en" is not null) = ("ganaderia"."aplicaciones"."anulado_por" is not null) and ("ganaderia"."aplicaciones"."anulado_por" is not null) = ("ganaderia"."aplicaciones"."motivo_de_anulacion" is not null)),
	CONSTRAINT "aplicaciones_motivo_de_anulacion_rango" CHECK ("ganaderia"."aplicaciones"."motivo_de_anulacion" is null or char_length("ganaderia"."aplicaciones"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."aplicaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."aplicaciones" ADD CONSTRAINT "aplicaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."aplicaciones" ADD CONSTRAINT "aplicaciones_animal_fk" FOREIGN KEY ("animal_id","empresa_id") REFERENCES "ganaderia"."animales"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."aplicaciones" ADD CONSTRAINT "aplicaciones_producto_fk" FOREIGN KEY ("producto_id","empresa_id") REFERENCES "ganaderia"."productos_sanitarios"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."aplicaciones" ADD CONSTRAINT "aplicaciones_jornada_fk" FOREIGN KEY ("jornada_id","empresa_id") REFERENCES "ganaderia"."jornadas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aplicaciones_animal_idx" ON "ganaderia"."aplicaciones" USING btree ("animal_id","fecha" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "aplicaciones_retiro_de_carne_idx" ON "ganaderia"."aplicaciones" USING btree ("empresa_id","retiro_de_carne_hasta") WHERE "ganaderia"."aplicaciones"."retiro_de_carne_hasta" is not null and "ganaderia"."aplicaciones"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "aplicaciones_retiro_de_leche_idx" ON "ganaderia"."aplicaciones" USING btree ("empresa_id","retiro_de_leche_hasta") WHERE "ganaderia"."aplicaciones"."retiro_de_leche_hasta" is not null and "ganaderia"."aplicaciones"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "aplicaciones_producto_idx" ON "ganaderia"."aplicaciones" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "aplicaciones_jornada_idx" ON "ganaderia"."aplicaciones" USING btree ("jornada_id") WHERE "ganaderia"."aplicaciones"."jornada_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "aplicaciones_clave_de_captura_unica" ON "ganaderia"."aplicaciones" USING btree ("empresa_id","clave_de_captura") WHERE "ganaderia"."aplicaciones"."clave_de_captura" is not null;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."aplicaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_animal_id" ON "ganaderia"."aplicaciones" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.animales p where p.id = aplicaciones.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.animales p where p.id = aplicaciones.animal_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));
--> statement-breakpoint
-- Forzar un retiro (vender, consumir o donar con el animal en retiro; control lechero) es una autorización con
-- responsabilidad legal por inocuidad: su rastro no se depura mientras exista la empresa (diseno-ganaderia.md §3.7 y §11.2).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.retiros', 'Inocuidad y responsabilidad legal: autorización de vender, consumir o donar animales en retiro')
ON CONFLICT DO NOTHING;
