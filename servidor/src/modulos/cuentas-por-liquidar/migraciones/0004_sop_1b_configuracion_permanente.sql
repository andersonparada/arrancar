-- Los cambios de las variables auditadas de Cuentas por liquidar se conservan mientras exista la empresa (SOP-1b).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('cuentas-por-liquidar.configuracion', 'Deja quién cambió los controles de los anticipos y de los gastos sin documento, y por qué.')
ON CONFLICT DO NOTHING;
