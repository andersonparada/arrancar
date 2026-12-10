-- PL-CR (§22.12): las retenciones de planilla y su faltante tienen su propio grupo del flujo. Solo toca los conceptos de sistema que siguen con el grupo con que los sembró la 0046 (si la empresa lo cambió, se respeta). Repetible.
UPDATE "bancos"."conceptos"
SET "grupo_de_flujo" = 'Retenciones de planilla pagadas'
WHERE "clave_de_sistema" = 'pago_de_isr_retenido' AND "grupo_de_flujo" = 'Pago de impuestos';
--> statement-breakpoint
UPDATE "bancos"."conceptos"
SET "grupo_de_flujo" = 'Retenciones de planilla pagadas'
WHERE "clave_de_sistema" = 'pago_de_retencion_a_tercero' AND "grupo_de_flujo" = 'Retenciones de planilla pagadas a terceros';
--> statement-breakpoint
UPDATE "bancos"."conceptos"
SET "grupo_de_flujo" = 'Faltante de efectivo'
WHERE "clave_de_sistema" = 'faltante_de_efectivo_de_planilla' AND "grupo_de_flujo" = 'Faltante de efectivo de planilla';
