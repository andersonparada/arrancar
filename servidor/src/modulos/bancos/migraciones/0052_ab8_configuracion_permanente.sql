-- Los cambios de las variables auditadas de Bancos (aprobaciones, sobregiro, estado de cuenta y fecha de las
-- anulaciones) se conservan mientras exista la empresa (AB-8).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('bancos.configuracion', 'Apaga o cambia los controles de los pagos de Bancos: muestra quién lo hizo y por qué.')
ON CONFLICT DO NOTHING;
