-- Los cambios de las variables auditadas de Contabilidad (`contabilidad.inventarios.ajuste_de_lo_salido`) se conservan
-- mientras exista la empresa (CT-INV-b).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('contabilidad.configuracion', 'Decide a qué cuenta va el costo ya salido de un flete o una rebaja: respalda las partidas.')
ON CONFLICT DO NOTHING;
