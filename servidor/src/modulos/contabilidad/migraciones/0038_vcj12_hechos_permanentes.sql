-- La auditoría de la bandeja de hechos (quién dio por resuelto a mano un movimiento, y por qué) no se depura mientras
-- exista la empresa: respalda que ese movimiento no tenga partida automática (C. Com. arts. 368, 373 y 376; C. Trib.
-- arts. 47 y 112). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('contabilidad.hechos', 'Quién dio por resuelto a mano un movimiento sin partida automática respalda la contabilidad mientras no prescriba la obligación (C. Com. arts. 368, 373 y 376; C. Trib. arts. 47 y 112)')
ON CONFLICT DO NOTHING;
