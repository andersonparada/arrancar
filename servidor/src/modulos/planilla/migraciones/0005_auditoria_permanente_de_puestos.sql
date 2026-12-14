-- PL-PU: la auditoría de los puestos no se depura mientras exista la empresa (catálogo de la migración 0024 del core).
-- El salario, el tipo de pago y los conceptos del puesto son lo que las condiciones copian y lo que luego se paga; el
-- libro de salarios y una inspección laboral piden saber cómo estaba. Corre como dueño, así que puede escribir en el
-- catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.puestos', 'El salario, el tipo de pago y los conceptos del puesto son lo que se copia a las condiciones y se paga, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
