ALTER TABLE "contabilidad"."inicios" ADD COLUMN "armadas_en" timestamp with time zone[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
-- De los inicios ya armados solo se conoce el armado vigente; los siguientes se van sumando.
UPDATE "contabilidad"."inicios" SET "armadas_en" = ARRAY["iniciada_en"] WHERE "iniciada_en" IS NOT NULL;
