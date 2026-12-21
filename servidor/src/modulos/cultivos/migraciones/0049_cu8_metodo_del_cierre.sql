ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "coproducto_aparte" text DEFAULT 'equivalente_por_valor' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "subproducto_aparte" text DEFAULT 'valor_neto_con_tope' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "sin_produccion_esperada" text DEFAULT 'avisar' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD COLUMN "origen_del_metodo" text DEFAULT 'vigente_al_cerrar' NOT NULL;--> statement-breakpoint
-- Decisión 6 de la respuesta del 2026-12-21: los cierres que ya existen se llenan con la configuración copiada en su ciclo
-- (la que llenó la migración 0039) y, si el ciclo no la tiene, con la configuración vigente de su empresa (empresa, cuenta,
-- instalación guardada en la base y, si no hay nada, el predeterminado). Llevan su propio origen para no hacerlos pasar por
-- una copia del ciclo. El archivo de configuración de la instalación no se lee desde SQL.
UPDATE cultivos.cierres_de_ciclo AS c
   SET coproducto_aparte = coalesce(ci.coproducto_aparte, coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        'equivalente_por_valor')),
       subproducto_aparte = coalesce(ci.subproducto_aparte, coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        'valor_neto_con_tope')),
       sin_produccion_esperada = coalesce(ci.sin_produccion_esperada, coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        'avisar')),
       origen_del_metodo = 'relleno_por_migracion'
  FROM cultivos.ciclos ci
  JOIN core.empresas e ON e.id = ci.empresa_id
 WHERE ci.id = c.ciclo_id AND ci.empresa_id = c.empresa_id;--> statement-breakpoint
ALTER TABLE "cultivos"."cierres_de_ciclo" ADD CONSTRAINT "cierres_de_ciclo_metodo_valido" CHECK ("cultivos"."cierres_de_ciclo"."coproducto_aparte" in ('equivalente_por_valor', 'valor_neto', 'rechazar')
      and "cultivos"."cierres_de_ciclo"."subproducto_aparte" in ('valor_neto_con_tope', 'sin_valor', 'rechazar')
      and "cultivos"."cierres_de_ciclo"."sin_produccion_esperada" in ('avisar', 'bloquear')
      and "cultivos"."cierres_de_ciclo"."origen_del_metodo" in ('copia_del_ciclo', 'vigente_al_cerrar', 'relleno_por_migracion'));