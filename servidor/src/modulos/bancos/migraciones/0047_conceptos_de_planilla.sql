-- PL-0b: ocho conceptos de sistema para Planilla (mismos que `dominio/conceptos-iniciales.ts`; si cambia uno, cambiar el otro), solo en las empresas que ya tienen catálogo (las demás lo reciben completo al abrir Conceptos). Si la empresa ya tiene un concepto sin clave con ese nombre (comparado como el índice único: sin mayúsculas, acentos ni espacios repetidos), se le pone la clave y se le alinea la clasificación; si no, se inserta; nunca se duplica ni se pisa. Los cinco pagos reservados por Planilla piden aprobación (como los demás reservados por un módulo); el efectivo para planilla (de sistema, como el de pagos), su devolución y su faltante, no. Repetible.
UPDATE "bancos"."conceptos" c
SET "clave_de_sistema" = s."clave", "aplica_a" = s."aplica_a", "actividad_de_flujo" = s."actividad",
    "grupo_de_flujo" = s."grupo", "pide_aprobacion" = s."pide_aprobacion", "activo" = true
FROM (VALUES
    ('pago_de_planilla', 'Pago de planilla', 'debito', 'operacion', 'Pagos de planilla', true),
    ('efectivo_para_planilla', 'Efectivo para planilla', 'debito', 'ninguna', NULL, false),
    ('devolucion_de_efectivo_para_planilla', 'Devolución de efectivo para planilla', 'credito', 'ninguna', NULL, false),
    ('faltante_de_efectivo_de_planilla', 'Faltante de efectivo de planilla', 'debito', 'operacion', 'Faltante de efectivo de planilla', false),
    ('pago_de_cuotas_igss', 'Pago de cuotas de IGSS, IRTRA e INTECAP', 'debito', 'operacion', 'Cuotas de IGSS, IRTRA e INTECAP', true),
    ('pago_de_isr_retenido', 'Pago de ISR retenido de planilla', 'debito', 'operacion', 'Pago de impuestos', true),
    ('pago_de_retencion_a_tercero', 'Pago de retenciones a terceros', 'debito', 'operacion', 'Retenciones de planilla pagadas a terceros', true),
    ('anticipo_de_salario', 'Anticipos de salario', 'debito', 'operacion', 'Anticipos de salario', true)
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
    ('pago_de_planilla', 'Pago de planilla', 'debito', 'operacion', 'Pagos de planilla', true),
    ('efectivo_para_planilla', 'Efectivo para planilla', 'debito', 'ninguna', NULL, false),
    ('devolucion_de_efectivo_para_planilla', 'Devolución de efectivo para planilla', 'credito', 'ninguna', NULL, false),
    ('faltante_de_efectivo_de_planilla', 'Faltante de efectivo de planilla', 'debito', 'operacion', 'Faltante de efectivo de planilla', false),
    ('pago_de_cuotas_igss', 'Pago de cuotas de IGSS, IRTRA e INTECAP', 'debito', 'operacion', 'Cuotas de IGSS, IRTRA e INTECAP', true),
    ('pago_de_isr_retenido', 'Pago de ISR retenido de planilla', 'debito', 'operacion', 'Pago de impuestos', true),
    ('pago_de_retencion_a_tercero', 'Pago de retenciones a terceros', 'debito', 'operacion', 'Retenciones de planilla pagadas a terceros', true),
    ('anticipo_de_salario', 'Anticipos de salario', 'debito', 'operacion', 'Anticipos de salario', true)
) AS s("clave", "nombre", "aplica_a", "actividad", "grupo", "pide_aprobacion")
WHERE EXISTS (SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id" AND c."clave_de_sistema" = s."clave"
  )
ON CONFLICT DO NOTHING;
