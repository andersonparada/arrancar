ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD COLUMN "porcentaje" numeric(5, 2);--> statement-breakpoint
-- Los cierres que ya existen quedan con el porcentaje vigente del contrato al migrar (no hay historial de otro modo).
UPDATE "cultivos"."ajustes_de_renta_al_cerrar" AS a
SET "porcentaje" = nullif(c."porcentaje_de_cosecha", 0)
FROM "parcelas"."contratos" AS c
WHERE c."id" = a."contrato_id" AND c."empresa_id" = a."empresa_id" AND c."porcentaje_de_cosecha" <= 100;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_renta_al_cerrar" ADD CONSTRAINT "ajustes_de_renta_al_cerrar_porcentaje_valido" CHECK ("cultivos"."ajustes_de_renta_al_cerrar"."porcentaje" is null or ("cultivos"."ajustes_de_renta_al_cerrar"."porcentaje" > 0 and "cultivos"."ajustes_de_renta_al_cerrar"."porcentaje" <= 100));