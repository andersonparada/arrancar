-- PL-PROV (docs/modulos/estudio-provision-de-indemnizacion.md §4). Corre como dueño de la base. El valor de fábrica de
-- `planilla.provisiones.indemnizacion` es «fiscal» y la semilla no traía su porcentaje: una empresa nueva no podía
-- calcular ninguna planilla. Solo se carga si nadie cargó la clave (soporte pudo hacerlo); queda en su bitácora.
WITH nuevas AS (
  INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente")
  SELECT 'provision_indemnizacion_fiscal_pct', '2026-01-01', 1, 8.3300,
         'Decreto 10-2012, art. 21 num. 8: reserva para indemnizaciones, hasta el 8.33 % del total de las remuneraciones anuales; Ac. Gub. 213-2013, art. 11'
   WHERE NOT EXISTS (SELECT 1 FROM "planilla"."parametros_legales" WHERE "clave" = 'provision_indemnizacion_fiscal_pct')
  RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
  jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;
