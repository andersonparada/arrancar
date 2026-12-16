-- PL-FTc: cada impresión de la constancia de liquidación y del certificado de trabajo queda en la auditoría y no se
-- depura mientras exista la empresa. La constancia firmada es la prueba del pago (CT art. 30 y Constitución art. 106) y su
-- reimpresión debe poder rastrearse; el certificado del art. 87 prueba que se entregó al terminar la relación. Corre como
-- dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.constancias', 'Cada impresión de la constancia de liquidación prueba qué se entregó y cuándo, mientras exista la empresa (CT art. 30; Constitución art. 106)'),
  ('planilla.certificados-de-trabajo', 'Cada impresión del certificado de trabajo prueba que se entregó al terminar la relación, mientras exista la empresa (CT art. 87)')
ON CONFLICT DO NOTHING;
