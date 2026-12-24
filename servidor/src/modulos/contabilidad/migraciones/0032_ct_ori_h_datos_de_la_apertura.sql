ALTER TABLE "contabilidad"."hechos" ADD COLUMN "apertura_vista" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contabilidad"."inicios" ADD COLUMN "modulos_de_la_apertura" text[];--> statement-breakpoint
ALTER TABLE "contabilidad"."partidas" ADD COLUMN "de_lo_recogido" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- En los inicios ya armados, los módulos con partida de apertura vigente; el dato exacto queda al rearmar.
UPDATE "contabilidad"."inicios" AS "i" SET "modulos_de_la_apertura" = coalesce(
  (SELECT array_agg("p"."origen_modulo" ORDER BY "p"."origen_modulo") FROM "contabilidad"."partidas" AS "p"
    WHERE "p"."empresa_id" = "i"."empresa_id" AND "p"."tipo" = 'apertura' AND "p"."origen_modulo" IS NOT NULL
      AND "p"."estado" <> 'anulada'),
  '{}'::text[])
 WHERE "i"."iniciada_en" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "contabilidad"."inicios" ADD CONSTRAINT "inicios_modulos_con_apertura" CHECK ("contabilidad"."inicios"."iniciada_en" is null or "contabilidad"."inicios"."modulos_de_la_apertura" is not null);