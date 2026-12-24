-- Los cambios de las variables auditadas de Activos fijos se conservan mientras exista la empresa (SOP-1b).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('activos-fijos.configuracion', 'Deja quién cambió desde qué mes se deprecian los bienes, y por qué.')
ON CONFLICT DO NOTHING;
