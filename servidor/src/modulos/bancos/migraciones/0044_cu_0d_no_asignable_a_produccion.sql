ALTER TABLE "bancos"."conceptos" ADD COLUMN "no_asignable_a_produccion" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "bancos"."conceptos" SET "no_asignable_a_produccion" = true WHERE "clave_de_sistema" IS NULL AND lower(btrim("nombre")) = 'comisiones bancarias';
