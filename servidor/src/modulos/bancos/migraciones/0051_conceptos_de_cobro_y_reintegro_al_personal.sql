-- PL-8d: dos conceptos de sistema para Planilla (mismos que `dominio/conceptos-iniciales.ts`; si cambia uno, cambiar el otro): `cobro_a_trabajador` (lo que el trabajador devuelve de un anticipo o una deuda, por depósito) y `reintegro_a_trabajador` (lo que se le devuelve de un descuento de más). Solo en las empresas que ya tienen catálogo (las demás lo reciben completo al abrir Conceptos). Si la empresa ya tiene un concepto sin clave con ese nombre (comparado como el índice único), se le pone la clave y se le alinea la clasificación; si no, se inserta; nunca se duplica ni se pisa. Repetible.
UPDATE "bancos"."conceptos" c
SET "clave_de_sistema" = s."clave", "aplica_a" = s."aplica_a", "actividad_de_flujo" = s."actividad",
    "grupo_de_flujo" = s."grupo", "pide_aprobacion" = s."pide_aprobacion", "activo" = true
FROM (VALUES
    ('cobro_a_trabajador', 'Cobros de anticipos y préstamos al personal', 'credito', 'operacion', 'Cobros de anticipos y préstamos al personal', true),
    ('reintegro_a_trabajador', 'Reintegros de descuentos al personal', 'debito', 'operacion', 'Reintegros de descuentos al personal', true)
) AS s("clave", "nombre", "aplica_a", "actividad", "grupo", "pide_aprobacion")
WHERE c."clave_de_sistema" IS NULL
  AND core.nombre_normalizado(c."nombre") = core.nombre_normalizado(s."nombre")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" x WHERE x."empresa_id" = c."empresa_id" AND x."clave_de_sistema" = s."clave"
  );--> statement-breakpoint
INSERT INTO "bancos"."conceptos"
  ("empresa_id", "clave_de_sistema", "nombre", "aplica_a", "actividad_de_flujo", "grupo_de_flujo",
   "es_cargo_bancario", "pide_datos_de_intereses", "admite_factura", "pide_aprobacion", "activo")
SELECT e."id", s."clave", s."nombre", s."aplica_a", s."actividad", s."grupo", false, false, false, s."pide_aprobacion", true
FROM "core"."empresas" e
CROSS JOIN (VALUES
    ('cobro_a_trabajador', 'Cobros de anticipos y préstamos al personal', 'credito', 'operacion', 'Cobros de anticipos y préstamos al personal', true),
    ('reintegro_a_trabajador', 'Reintegros de descuentos al personal', 'debito', 'operacion', 'Reintegros de descuentos al personal', true)
) AS s("clave", "nombre", "aplica_a", "actividad", "grupo", "pide_aprobacion")
WHERE EXISTS (SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id" AND c."clave_de_sistema" = s."clave"
  )
ON CONFLICT DO NOTHING;
