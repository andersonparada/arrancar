-- PL-CR (diseno-planilla.md §23.2): «excedente» era la iniciativa archivada; el nombre queda como el límite común del
-- art. 96 e). Corre como dueño de la base y no hay datos en producción.
ALTER TABLE "planilla"."parametros_legales" DROP CONSTRAINT "parametros_legales_clave_valida";--> statement-breakpoint
UPDATE "planilla"."parametros_legales" SET "clave" = 'embargo_comun_max_pct' WHERE "clave" = 'embargo_excedente_max_pct';--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ADD CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_comun_max_pct', 'embargo_adicional_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas'));
