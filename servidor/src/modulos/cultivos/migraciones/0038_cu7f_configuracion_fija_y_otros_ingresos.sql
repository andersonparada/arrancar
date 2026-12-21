ALTER TABLE "cultivos"."cosechas" DROP CONSTRAINT "cosechas_valuacion_valida";--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD COLUMN "coproducto_aparte" text;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD COLUMN "subproducto_aparte" text;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD COLUMN "sin_produccion_esperada" text;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD COLUMN "cuenta_de_otros_ingresos_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_cuenta_de_otros_ingresos_fk" FOREIGN KEY ("cuenta_de_otros_ingresos_id","empresa_id") REFERENCES "contabilidad"."cuentas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_configuracion_de_cosechas_completa" CHECK (("cultivos"."ciclos"."coproducto_aparte" is null) = ("cultivos"."ciclos"."subproducto_aparte" is null) and ("cultivos"."ciclos"."subproducto_aparte" is null) = ("cultivos"."ciclos"."sin_produccion_esperada" is null));--> statement-breakpoint
ALTER TABLE "cultivos"."ciclos" ADD CONSTRAINT "ciclos_configuracion_de_cosechas_valida" CHECK (("cultivos"."ciclos"."coproducto_aparte" is null or "cultivos"."ciclos"."coproducto_aparte" in ('equivalente_por_valor', 'valor_neto', 'rechazar'))
      and ("cultivos"."ciclos"."subproducto_aparte" is null or "cultivos"."ciclos"."subproducto_aparte" in ('valor_neto_con_tope', 'sin_valor', 'rechazar'))
      and ("cultivos"."ciclos"."sin_produccion_esperada" is null or "cultivos"."ciclos"."sin_produccion_esperada" in ('avisar', 'bloquear')));--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_cuenta_de_otros_ingresos_coherente" CHECK (("cultivos"."cosechas"."valuacion" = 'otros_ingresos') = ("cultivos"."cosechas"."cuenta_de_otros_ingresos_id" is not null));--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_valuacion_valida" CHECK ("cultivos"."cosechas"."valuacion" in ('costo', 'valor_de_referencia', 'otros_ingresos'));