INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.intereses', 'Quién encendió o apagó el interés por mora, por qué y qué aviso aceptó.'),
  ('cuentas-por-cobrar.pactos-de-interes', 'La tasa de mora pactada con cada cliente y sus cambios.'),
  ('cuentas-por-cobrar.intereses-liquidados', 'Intereses por mora cobrados con documento o perdonados, con su motivo.')
ON CONFLICT DO NOTHING;
