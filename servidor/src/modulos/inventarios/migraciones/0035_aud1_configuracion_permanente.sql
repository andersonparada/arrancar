-- Los cambios de las variables auditadas de Inventarios (la aprobación de ajustes) se conservan mientras exista la
-- empresa (AUD-1).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('inventarios.configuracion', 'Deja quién apagó o cambió la aprobación de los ajustes de inventario y por qué.')
ON CONFLICT DO NOTHING;
