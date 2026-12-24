-- Los cambios de las variables auditadas de Cuentas por pagar se conservan mientras exista la empresa (SOP-1b).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('cuentas-por-pagar.configuracion', 'Deja quién cambió los topes de las diferencias de una deuda o cómo se pagan en otra moneda, y por qué.')
ON CONFLICT DO NOTHING;
