-- Los cambios de las variables auditadas de Caja chica (topes, vales de gasto y separación de funciones) se conservan
-- mientras exista la empresa (AUD-1).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('caja-chica.configuracion', 'Deja quién cambió los topes y controles de la caja chica y por qué.')
ON CONFLICT DO NOTHING;
