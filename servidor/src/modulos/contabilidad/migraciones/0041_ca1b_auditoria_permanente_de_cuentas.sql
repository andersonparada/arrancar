-- CA-1b: el rubro de una cuenta decide el patrimonio y los estados; quién lo cambió no se depura.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('contabilidad.cuentas', 'Quién cambió el rubro de una cuenta respalda los estados financieros mientras no prescriba la obligación (C. Com. arts. 368 y 376; C. Trib. arts. 47 y 112)')
ON CONFLICT DO NOTHING;
