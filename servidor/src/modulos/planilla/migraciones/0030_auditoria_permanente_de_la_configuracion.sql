-- PL-10 (revisión): los cambios de las variables auditadas de Planilla (como `planilla.isr.mes_de_retencion`, que decide el
-- monto que se entera a la SAT) dejan entradas en `planilla.configuracion`; no se depuran mientras exista la empresa
-- (catálogo de la migración 0024 del core). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.configuracion', 'Quién cambió una variable auditada de Planilla (como el mes del ISR retenido), cuándo, con qué motivo y el valor anterior y el nuevo')
ON CONFLICT DO NOTHING;
