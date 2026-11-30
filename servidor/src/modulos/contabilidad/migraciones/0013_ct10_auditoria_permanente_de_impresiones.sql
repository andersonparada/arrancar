-- La auditoría de las impresiones y de las habilitaciones de folios no se depura mientras exista la empresa: dice qué
-- hojas se anularon y con qué resolución se imprimió cada libro (C. Com. arts. 368, 373, 376 y 382; C. Trib. arts. 47,
-- 85 y 112). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('contabilidad.impresiones', 'Anular una hoja impresa de un libro contable y sus folios respalda la contabilidad mientras no prescriba la obligación (C. Com. arts. 368, 373, 376 y 382; C. Trib. arts. 47 y 112)'),
  ('contabilidad.folios', 'Cada habilitación de folios de un libro respalda en qué hojas autorizadas se imprimió (C. Com. arts. 368, 373, 376 y 382; C. Trib. arts. 47, 85 y 112)')
ON CONFLICT DO NOTHING;
