ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "en_la_liquidacion" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "monto_en_la_liquidacion" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "alcanza_indemnizacion" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- PL-8f (§37): lo existente se rellena según su forma (decisión 3 del representante). El disparador que protege un
-- descuento ya aplicado se apaga solo durante el relleno: el relleno es del dueño de la base, no un cambio de la orden.
ALTER TABLE "planilla"."descuentos_programados" DISABLE TRIGGER "proteger_descuento_aplicado";--> statement-breakpoint
UPDATE "planilla"."descuentos_programados"
   SET "en_la_liquidacion" = CASE WHEN "forma" = 'porcentaje' THEN 'porcentaje_de_la_orden' ELSE 'no_alcanza' END
 WHERE "clase" IN ('embargo_alimentos', 'embargo_comun');--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ENABLE TRIGGER "proteger_descuento_aplicado";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_en_la_liquidacion_valida" CHECK ("planilla"."descuentos_programados"."en_la_liquidacion" is null or "planilla"."descuentos_programados"."en_la_liquidacion" in ('no_alcanza', 'porcentaje_de_la_orden', 'hasta_el_limite', 'monto_ordenado'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_en_la_liquidacion_de_embargos" CHECK (("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun')) = ("planilla"."descuentos_programados"."en_la_liquidacion" is not null));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_monto_en_la_liquidacion" CHECK (("planilla"."descuentos_programados"."en_la_liquidacion" is not distinct from 'monto_ordenado') = ("planilla"."descuentos_programados"."monto_en_la_liquidacion" is not null)
      and ("planilla"."descuentos_programados"."monto_en_la_liquidacion" is null or ("planilla"."descuentos_programados"."monto_en_la_liquidacion" > 0
        and ("planilla"."descuentos_programados"."monto_total" is null or "planilla"."descuentos_programados"."monto_en_la_liquidacion" <= "planilla"."descuentos_programados"."monto_total")))
      and ("planilla"."descuentos_programados"."en_la_liquidacion" is distinct from 'porcentaje_de_la_orden' or "planilla"."descuentos_programados"."forma" = 'porcentaje'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_indemnizacion_solo_de_alimentos" CHECK (not "planilla"."descuentos_programados"."alcanza_indemnizacion"
      or ("planilla"."descuentos_programados"."clase" = 'embargo_alimentos' and "planilla"."descuentos_programados"."en_la_liquidacion" <> 'no_alcanza'));