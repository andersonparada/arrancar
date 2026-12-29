-- «Ya me dieron la factura»: quien registraba documentos recibe el permiso de anotar la factura de un recibo. Cubre los
-- roles (`core.rol_permisos`) y los permisos directos (`core.usuario_permisos`).
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'libro-de-compras.documentos.respaldar' FROM "core"."rol_permisos"
WHERE "permiso" = 'libro-de-compras.documentos.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'libro-de-compras.documentos.respaldar' FROM "core"."usuario_permisos"
WHERE "permiso" = 'libro-de-compras.documentos.crear'
ON CONFLICT DO NOTHING;
