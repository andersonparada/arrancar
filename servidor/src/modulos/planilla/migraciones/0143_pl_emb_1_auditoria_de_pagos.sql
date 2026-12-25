-- PL-EMB-1, paso 5b (docs/modulos/diseno-planilla.md §43.9): el rastro de los pagos de retenciones es permanente.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.pagos-de-retenciones', 'Quién entregó a un tercero lo retenido a un trabajador y por qué se anuló se conserva mientras exista la empresa (Código de Trabajo, art. 97; CPCyM art. 307)')
ON CONFLICT DO NOTHING;
