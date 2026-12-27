-- GAN-Eb8: se publican los permisos de los lotes por cabezas. Quien podía dar de baja anota las muertes del día y quien
-- podía anular bajas anula movimientos de lote. Cubre los roles y los permisos directos.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'ganaderia.muertes.crear' FROM "core"."rol_permisos" WHERE "permiso" = 'ganaderia.bajas.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'ganaderia.muertes.crear' FROM "core"."usuario_permisos" WHERE "permiso" = 'ganaderia.bajas.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'ganaderia.lotes.anular' FROM "core"."rol_permisos" WHERE "permiso" = 'ganaderia.bajas.anular'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'ganaderia.lotes.anular' FROM "core"."usuario_permisos" WHERE "permiso" = 'ganaderia.bajas.anular'
ON CONFLICT DO NOTHING;
