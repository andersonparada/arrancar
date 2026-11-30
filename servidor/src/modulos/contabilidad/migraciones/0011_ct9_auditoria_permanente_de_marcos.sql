-- La auditoría del marco contable no se depura mientras exista la empresa: dice con qué marco se prepararon los estados
-- de cada ejercicio (C. Com. arts. 368, 373, 375 y 376; C. Trib. arts. 47 y 112 «A»). Corre como dueño, así que puede
-- escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('contabilidad.marcos', 'El marco contable de cada ejercicio respalda cómo se prepararon los estados financieros mientras no prescriba la obligación (C. Com. arts. 368, 373, 375 y 376; C. Trib. arts. 47 y 112 «A»)')
ON CONFLICT DO NOTHING;
