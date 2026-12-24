-- Los cambios de los controles auditados de Ventas y cobros (topes, crédito, lotes vencidos) se conservan mientras
-- exista la empresa (CXC-3b-R).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('cuentas-por-cobrar.configuracion', 'Apaga o cambia los controles de ventas y caja: muestra quién lo hizo y por qué.')
ON CONFLICT DO NOTHING;
