-- PL-PROV-0 (docs/modulos/diseno-planilla.md §41; respuesta del dueño del 2026-12-24: apagada con aviso). Corre como
-- dueño de la base. El valor de fábrica de `planilla.provisiones.indemnizacion` pasa de «fiscal» a «ninguna»: la empresa
-- que ya provisionaba con el de fábrica (recibos con esa línea o saldo inicial de esa provisión, sin valor guardado en
-- empresa, cuenta ni instalación) recibe «fiscal» explícito, con motivo y auditoría, para que nada cambie en silencio.
-- Lo aprobado no se recalcula. El archivo de instalación no se ve desde aquí.
WITH afectadas AS (
  SELECT e."id" AS empresa_id, e."cuenta_id"
    FROM "core"."empresas" e
   WHERE (EXISTS (SELECT 1 FROM "planilla"."lineas_de_recibo" l
                   WHERE l."empresa_id" = e."id" AND l."naturaleza" = 'provision_indemnizacion')
       OR EXISTS (SELECT 1 FROM "planilla"."saldos_iniciales" s
                   WHERE s."empresa_id" = e."id" AND s."provision_indemnizacion" > 0))
     AND NOT EXISTS (SELECT 1 FROM "core"."configuraciones" c
                      WHERE c."clave" = 'planilla.provisiones.indemnizacion'
                        AND (c."nivel" = 'instalacion'
                          OR (c."nivel" = 'cuenta' AND c."cuenta_id" = e."cuenta_id")
                          OR (c."nivel" = 'empresa' AND c."empresa_id" = e."id")))
), fijadas AS (
  INSERT INTO "core"."configuraciones" ("nivel", "cuenta_id", "empresa_id", "clave", "valor")
  SELECT 'empresa', "cuenta_id", empresa_id, 'planilla.provisiones.indemnizacion', '"fiscal"'::jsonb FROM afectadas
  RETURNING "cuenta_id", "empresa_id", "clave"
)
INSERT INTO "core"."auditoria" ("cuenta_id", "empresa_id", "usuario_id", "recurso", "registro_id", "accion", "motivo", "anterior")
SELECT "cuenta_id", "empresa_id", NULL, 'planilla.configuracion', "clave", 'configurar',
  'El valor de fábrica pasa a no provisionar: se deja explícito el que la empresa ya usaba',
  jsonb_build_object('clave', "clave", 'nivel', 'empresa', 'valorAnterior', 'fiscal', 'origenAnterior', 'predeterminado',
    'guardadoEnElNivel', NULL, 'valorNuevo', 'fiscal', 'valorQueQueda', 'fiscal')
  FROM fijadas;
