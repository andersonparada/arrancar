-- CXC-3d: concepto de sistema propio para la nota de crédito del depósito de efectivo cobrado directo (diseño de Ventas y caja
-- §24.8-E, VU-C2): distinto de «Cobros a clientes», porque el cobro ya acreditó a Clientes contra «Valores por depositar» y el
-- depósito no es un segundo cobro. Mismo que `dominio/conceptos-iniciales.ts`. Solo en las empresas que ya tienen catálogo (las
-- demás lo reciben completo al abrir Conceptos). El nombre se compara con `core.nombre_normalizado`; un concepto propio del mismo
-- nombre con movimientos se renombra a «(anterior)» y el de sistema se inserta aparte, como en la 0039. Repetible.
-- Es un concepto reservado por un módulo: pide aprobación si se elige a mano con el módulo apagado (regla de la 0041).
-- Los depósitos que hubieran quedado con «Cobros a clientes» antes de esta migración no existen en producción (CXC-3d no se había unido).
UPDATE "bancos"."conceptos" c
SET "nombre" = c."nombre" || CASE
  WHEN EXISTS (
    SELECT 1 FROM "bancos"."conceptos" x
    WHERE x."empresa_id" = c."empresa_id"
      AND core.nombre_normalizado(x."nombre") = core.nombre_normalizado(c."nombre" || ' (anterior)')
  ) THEN ' (anterior ' || c."id"::text || ')'
  ELSE ' (anterior)'
END
WHERE c."clave_de_sistema" IS NULL
  AND core.nombre_normalizado(c."nombre") = core.nombre_normalizado('Depósito de efectivo cobrado')
  AND (
    EXISTS (SELECT 1 FROM "bancos"."movimientos" m WHERE m."concepto_id" = c."id")
    OR EXISTS (SELECT 1 FROM "bancos"."desglose_de_movimientos" d WHERE d."concepto_id" = c."id")
  );--> statement-breakpoint
UPDATE "bancos"."conceptos" c
SET "clave_de_sistema" = 'deposito_de_efectivo_cobrado', "aplica_a" = 'credito', "actividad_de_flujo" = 'operacion',
    "grupo_de_flujo" = 'Cobros a clientes', "activo" = true, "pide_aprobacion" = true
WHERE c."clave_de_sistema" IS NULL
  AND core.nombre_normalizado(c."nombre") = core.nombre_normalizado('Depósito de efectivo cobrado')
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" x
    WHERE x."empresa_id" = c."empresa_id" AND x."clave_de_sistema" = 'deposito_de_efectivo_cobrado'
  );--> statement-breakpoint
INSERT INTO "bancos"."conceptos"
  ("empresa_id", "clave_de_sistema", "nombre", "aplica_a", "actividad_de_flujo", "grupo_de_flujo",
   "es_cargo_bancario", "pide_datos_de_intereses", "admite_factura", "pide_aprobacion", "activo")
SELECT e."id", 'deposito_de_efectivo_cobrado', 'Depósito de efectivo cobrado', 'credito', 'operacion', 'Cobros a clientes',
  false, false, false, true, true
FROM "core"."empresas" e
WHERE EXISTS (SELECT 1 FROM "bancos"."conceptos" c WHERE c."empresa_id" = e."id")
  AND NOT EXISTS (
    SELECT 1 FROM "bancos"."conceptos" c
    WHERE c."empresa_id" = e."id" AND c."clave_de_sistema" = 'deposito_de_efectivo_cobrado'
  )
ON CONFLICT DO NOTHING;
