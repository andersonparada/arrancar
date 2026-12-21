ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "coproducto_aparte" text DEFAULT 'equivalente_por_valor' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "subproducto_aparte" text DEFAULT 'valor_neto_con_tope' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "sin_produccion_esperada" text DEFAULT 'avisar' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "origen_del_metodo" text DEFAULT 'vigente_al_cerrar' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_metodo_valido" CHECK ("cultivos"."cierres_de_ciclo"."coproducto_aparte" in ('equivalente_por_valor', 'valor_neto', 'rechazar')
      and "cultivos"."cierres_de_ciclo"."subproducto_aparte" in ('valor_neto_con_tope', 'sin_valor', 'rechazar')
      and "cultivos"."cierres_de_ciclo"."sin_produccion_esperada" in ('avisar', 'bloquear')
      and "cultivos"."cierres_de_ciclo"."origen_del_metodo" in ('copia_del_ciclo', 'vigente_al_cerrar'));