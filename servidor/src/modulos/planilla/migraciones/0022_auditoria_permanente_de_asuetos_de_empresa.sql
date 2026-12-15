-- PL-1b: la auditoría de los asuetos que concede la empresa no se depura mientras exista la empresa: un asueto anual
-- usado más de un año puede ser condición adquirida (Código de Trabajo, art. 20) y hay que poder probar quién lo
-- concedió, cuándo y cuándo se quitó. Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.asuetos-de-empresa', 'Un asueto que la empresa concede cada año puede ser condición adquirida; su rastro se conserva mientras exista la empresa (Código de Trabajo, art. 20)')
ON CONFLICT DO NOTHING;
