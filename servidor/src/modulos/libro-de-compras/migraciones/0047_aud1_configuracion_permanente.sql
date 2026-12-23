-- Los cambios de las variables auditadas del Libro de compras (el bloqueo de períodos declarados) se conservan mientras
-- exista la empresa (AUD-1).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('libro-de-compras.configuracion', 'Deja quién encendió o apagó el bloqueo de períodos declarados y por qué.')
ON CONFLICT DO NOTHING;
