CREATE TABLE "ganaderia"."registros_diarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"lote_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"huevos_buenos" integer,
	"huevos_sucios" integer,
	"huevos_rotos" integer,
	"alimento_kg" numeric(12, 2),
	"observaciones" text,
	"clave_de_captura" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "registros_diarios_huevos_buenos" CHECK ("ganaderia"."registros_diarios"."huevos_buenos" is null or "ganaderia"."registros_diarios"."huevos_buenos" between 0 and 1000000),
	CONSTRAINT "registros_diarios_huevos_sucios" CHECK ("ganaderia"."registros_diarios"."huevos_sucios" is null or "ganaderia"."registros_diarios"."huevos_sucios" between 0 and 1000000),
	CONSTRAINT "registros_diarios_huevos_rotos" CHECK ("ganaderia"."registros_diarios"."huevos_rotos" is null or "ganaderia"."registros_diarios"."huevos_rotos" between 0 and 1000000),
	CONSTRAINT "registros_diarios_alimento_positivo" CHECK ("ganaderia"."registros_diarios"."alimento_kg" is null or "ganaderia"."registros_diarios"."alimento_kg" > 0),
	CONSTRAINT "registros_diarios_observaciones_largo" CHECK (("ganaderia"."registros_diarios"."observaciones" is null or (char_length("ganaderia"."registros_diarios"."observaciones") between 1 and 300 and "ganaderia"."registros_diarios"."observaciones" = btrim("ganaderia"."registros_diarios"."observaciones")))),
	CONSTRAINT "registros_diarios_con_algun_dato" CHECK (num_nonnulls("ganaderia"."registros_diarios"."huevos_buenos", "ganaderia"."registros_diarios"."huevos_sucios", "ganaderia"."registros_diarios"."huevos_rotos", "ganaderia"."registros_diarios"."alimento_kg", "ganaderia"."registros_diarios"."observaciones") >= 1),
	CONSTRAINT "registros_diarios_estado_valido" CHECK ("ganaderia"."registros_diarios"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "registros_diarios_anulacion_completa" CHECK (("ganaderia"."registros_diarios"."estado" = 'anulado') = ("ganaderia"."registros_diarios"."anulado_en" is not null) and ("ganaderia"."registros_diarios"."anulado_en" is not null) = ("ganaderia"."registros_diarios"."anulado_por" is not null) and ("ganaderia"."registros_diarios"."anulado_por" is not null) = ("ganaderia"."registros_diarios"."motivo_de_anulacion" is not null)),
	CONSTRAINT "registros_diarios_motivo_de_anulacion_rango" CHECK ("ganaderia"."registros_diarios"."motivo_de_anulacion" is null or char_length("ganaderia"."registros_diarios"."motivo_de_anulacion") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."registros_diarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" DROP CONSTRAINT "lotes_finalidad_valida";--> statement-breakpoint
ALTER TABLE "ganaderia"."registros_diarios" ADD CONSTRAINT "registros_diarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."registros_diarios" ADD CONSTRAINT "registros_diarios_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "ganaderia"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ganaderia"."registros_diarios" ADD CONSTRAINT "registros_diarios_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "registros_diarios_clave_unica" ON "ganaderia"."registros_diarios" USING btree ("empresa_id","clave_de_captura");--> statement-breakpoint
CREATE INDEX "registros_diarios_lote_idx" ON "ganaderia"."registros_diarios" USING btree ("lote_id","fecha") WHERE "ganaderia"."registros_diarios"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "registros_diarios_fecha_idx" ON "ganaderia"."registros_diarios" USING btree ("empresa_id","fecha") WHERE "ganaderia"."registros_diarios"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "registros_diarios_localidad_idx" ON "ganaderia"."registros_diarios" USING btree ("localidad_id");--> statement-breakpoint
ALTER TABLE "ganaderia"."lotes" ADD CONSTRAINT "lotes_finalidad_valida" CHECK ("ganaderia"."lotes"."finalidad" in ('levante', 'engorde', 'cria', 'ordeno', 'postura', 'reemplazo', 'descarte', 'otro'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."registros_diarios" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "padre_lote_id" ON "ganaderia"."registros_diarios" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (exists (select 1 from ganaderia.lotes p where p.id = registros_diarios.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid))) WITH CHECK (exists (select 1 from ganaderia.lotes p where p.id = registros_diarios.lote_id and p.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)));--> statement-breakpoint
-- GAN-H2 (`planes-2026-12-26/GAN-HC.md` §2.4 y §2.5): lo que Drizzle no expresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('ganaderia.registros-diarios', 'Soporte de la producción de huevos y del alimento: anular una anotación cambia lo recogido (NIC 41)')
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- Los huevos recogidos por finca, lote y día, y si ese día el lote estaba en retiro de huevos (por sus aplicaciones o por
-- el que trajeron las aves pasadas). Así una aplicación atrasada o anulada corrige sola el pasado. Corre como el dueño, la
-- empresa sale de `app.empresa_id` y **no limita por finca**: quien la llama deja las que el operador ve.
CREATE OR REPLACE FUNCTION ganaderia.huevos_recogidos(p_desde date, p_hasta date)
RETURNS TABLE (
  localidad_id uuid, lote_id uuid, fecha date, propiedad text, buenos integer, sucios integer, rotos integer,
  en_retiro boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.localidad_id, r.lote_id, r.fecha, l.propiedad,
         coalesce(sum(r.huevos_buenos), 0)::int, coalesce(sum(r.huevos_sucios), 0)::int,
         coalesce(sum(r.huevos_rotos), 0)::int,
         EXISTS (
           SELECT 1 FROM ganaderia.aplicaciones a
            WHERE a.empresa_id = r.empresa_id AND a.lote_id = r.lote_id AND a.estado = 'vigente'
              AND r.fecha BETWEEN a.fecha AND a.retiro_de_huevos_hasta
         ) OR EXISTS (
           SELECT 1 FROM ganaderia.movimientos_de_lote m
            WHERE m.empresa_id = r.empresa_id AND m.lote_id = r.lote_id AND m.estado = 'vigente'
              AND r.fecha BETWEEN m.fecha AND m.retiro_de_huevos_hasta
         )
    FROM ganaderia.registros_diarios r
    JOIN ganaderia.lotes l ON l.id = r.lote_id AND l.empresa_id = r.empresa_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.estado = 'vigente' AND r.fecha BETWEEN p_desde AND p_hasta
     AND num_nonnulls(r.huevos_buenos, r.huevos_sucios, r.huevos_rotos) > 0
   GROUP BY r.localidad_id, r.lote_id, r.fecha, r.empresa_id, l.propiedad
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.huevos_recogidos(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.huevos_recogidos(date, date) TO arrancar_app;
