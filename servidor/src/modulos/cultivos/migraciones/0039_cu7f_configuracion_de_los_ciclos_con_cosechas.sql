-- CU-7f (condición (c) de la respuesta del 2026-12-15): los ciclos que ya tienen cosechas copian la configuración vigente
-- de su empresa al migrar (empresa, cuenta, instalación guardada en la base y, si no hay nada, el predeterminado). El
-- archivo de configuración de la instalación (`RUTA_CONFIG_INSTALACION`) no se lee desde SQL: si fijó alguno de estos
-- tres valores y la base no, el ciclo toma el predeterminado. Repetible: solo toca ciclos sin copia.
UPDATE cultivos.ciclos AS c
   SET coproducto_aparte = v.coproducto_aparte,
       subproducto_aparte = v.subproducto_aparte,
       sin_produccion_esperada = v.sin_produccion_esperada
  FROM (
    SELECT ci.id,
      coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.coproducto_aparte'),
        'equivalente_por_valor'
      ) AS coproducto_aparte,
      coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.subproducto_aparte'),
        'valor_neto_con_tope'
      ) AS subproducto_aparte,
      coalesce(
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'empresa' AND cf.empresa_id = ci.empresa_id AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'cuenta' AND cf.cuenta_id = e.cuenta_id AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        (SELECT cf.valor #>> '{}' FROM core.configuraciones cf
          WHERE cf.nivel = 'instalacion' AND cf.clave = 'cultivos.cosechas.sin_produccion_esperada'),
        'avisar'
      ) AS sin_produccion_esperada
      FROM cultivos.ciclos ci
      JOIN core.empresas e ON e.id = ci.empresa_id
     WHERE ci.coproducto_aparte IS NULL
       AND EXISTS (SELECT 1 FROM cultivos.cosechas co WHERE co.ciclo_id = ci.id)
  ) AS v
 WHERE c.id = v.id;
