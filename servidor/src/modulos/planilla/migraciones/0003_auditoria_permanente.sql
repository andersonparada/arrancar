-- PL-1: la auditoría de los conceptos, de los datos patronales y de las fiestas locales no se depura mientras exista la
-- empresa (catálogo de la migración 0024 del core). Los conceptos y sus afectaciones fijan lo que cotiza al IGSS y entra
-- en las prestaciones (Acuerdo 1421 art. 4); los datos patronales deciden si se retiene el IGSS (AG 9-2023); las fiestas
-- locales cambian el asueto que se paga (CT art. 127). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.conceptos', 'Los conceptos y sus afectaciones fijan lo que cotiza al IGSS y entra en las prestaciones, mientras exista la empresa (Acuerdo 1421 art. 4)'),
  ('planilla.datos-patronales', 'La inscripción en el IGSS decide si la planilla retiene la cuota laboral, mientras exista la empresa (AG 9-2023)'),
  ('planilla.fiestas-locales', 'La fiesta de la localidad cambia el asueto que se paga, mientras exista la empresa (Código de Trabajo, art. 127)')
ON CONFLICT DO NOTHING;
