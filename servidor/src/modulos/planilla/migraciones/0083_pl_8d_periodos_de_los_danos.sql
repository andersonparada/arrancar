-- La deuda por daños lleva el mismo plan mínimo que el anticipo (CT art. 99; diseño de Planilla §37.19).
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_anticipo_con_periodos";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DISABLE TRIGGER "proteger_descuento_aplicado";--> statement-breakpoint
-- Las deudas por daños anteriores, en cualquier estado, quedan con el mínimo legal; no cambia cuotas ni planillas.
UPDATE "planilla"."descuentos_programados" SET "periodos_minimos_del_plan" = 5
  WHERE "subtipo_de_deuda" = 'danos' AND "periodos_minimos_del_plan" IS NULL;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ENABLE TRIGGER "proteger_descuento_aplicado";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_periodos_del_plan" CHECK (("planilla"."descuentos_programados"."clase" = 'anticipo' or "planilla"."descuentos_programados"."subtipo_de_deuda" is not distinct from 'danos') = ("planilla"."descuentos_programados"."periodos_minimos_del_plan" is not null)
        and ("planilla"."descuentos_programados"."periodos_minimos_del_plan" is null or "planilla"."descuentos_programados"."periodos_minimos_del_plan" >= 5));--> statement-breakpoint
-- Lista, para revisar a mano, los daños anteriores que la versión anterior dejaba cobrar en menos planillas.
DO $$
DECLARE d record;
BEGIN
  FOR d IN SELECT "id", "empresa_id" FROM "planilla"."descuentos_programados"
    WHERE "subtipo_de_deuda" = 'danos' AND "estado" = 'vigente'
      AND ("autorizacion_escrita" OR "forma" = 'porcentaje' OR "cuota" > ceil("monto_total" * 100 / 5) / 100)
  LOOP
    RAISE WARNING 'Revise a mano la deuda por daños % de la empresa %: plazo menor que el mínimo', d."id", d."empresa_id";
  END LOOP;
END $$;
