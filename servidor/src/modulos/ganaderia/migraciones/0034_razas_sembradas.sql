CREATE TABLE "ganaderia"."razas_sembradas" (
	"empresa_id" uuid NOT NULL,
	"especie" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "razas_sembradas_empresa_id_especie_pk" PRIMARY KEY("empresa_id","especie"),
	CONSTRAINT "razas_sembradas_especie_valida" CHECK ("ganaderia"."razas_sembradas"."especie" in ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular'))
);
--> statement-breakpoint
ALTER TABLE "ganaderia"."razas_sembradas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ganaderia"."razas_sembradas" ADD CONSTRAINT "razas_sembradas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "ganaderia"."razas_sembradas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);
--> statement-breakpoint
-- Las empresas que ya tienen razas de una especie, o que borraron alguna, no vuelven a recibir su lista sugerida.
INSERT INTO "ganaderia"."razas_sembradas" ("empresa_id", "especie")
SELECT "empresa_id", "especie" FROM "ganaderia"."razas"
UNION
SELECT a."empresa_id", a."anterior" ->> 'especie' FROM "core"."auditoria" a
 WHERE a."recurso" = 'ganaderia.razas' AND a."accion" = 'eliminar' AND a."empresa_id" IS NOT NULL
   AND a."anterior" ->> 'especie' IN ('bovino', 'bubalino', 'porcino', 'ovino', 'caprino', 'ave', 'equino', 'asnal', 'mular');
