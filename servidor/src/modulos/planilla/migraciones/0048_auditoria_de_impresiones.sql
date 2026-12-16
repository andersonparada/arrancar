-- PL-FTc: cada PDF generado de la constancia de liquidación y del certificado de trabajo queda en la auditoría y no se
-- depura mientras exista la empresa. La constancia firmada es la prueba del pago (CT art. 30 y Constitución art. 106) y su
-- reimpresión debe poder rastrearse; la entrada del certificado del art. 87 prueba que se generó, no que se entregó (eso lo
-- prueba el recibido firmado del trabajador). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.constancias', 'Cada impresión de la constancia de liquidación prueba qué se entregó y cuándo, mientras exista la empresa (CT art. 30; Constitución art. 106)'),
  ('planilla.certificados-de-trabajo', 'Cada certificado de trabajo generado prueba que se produjo al terminar la relación, mientras exista la empresa (CT art. 87)')
ON CONFLICT DO NOTHING;
