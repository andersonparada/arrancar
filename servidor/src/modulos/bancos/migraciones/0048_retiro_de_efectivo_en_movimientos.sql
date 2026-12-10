ALTER TABLE "bancos"."movimientos" ADD COLUMN "es_retiro_de_efectivo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Los retiros ya hechos: un movimiento con origen cuyo concepto o reparto es de efectivo (retiro, devolución o faltante). Un retiro gastado por completo antes de esta migración no deja otra huella y no se marca.
UPDATE "bancos"."movimientos" m
SET "es_retiro_de_efectivo" = true
WHERE m."modulo_de_origen" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "bancos"."conceptos" c
    WHERE c."clave_de_sistema" IN ('efectivo_para_pagos', 'devolucion_de_efectivo_para_pagos', 'faltante_de_efectivo',
                                   'efectivo_para_planilla', 'devolucion_de_efectivo_para_planilla', 'faltante_de_efectivo_de_planilla')
      AND (c."id" = m."concepto_id"
           OR c."id" IN (SELECT d."concepto_id" FROM "bancos"."desglose_de_movimientos" d WHERE d."movimiento_id" = m."id"))
  );
